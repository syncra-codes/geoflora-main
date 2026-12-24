// Dashboards, review queues, duplicate records and the Verifier's history.
import request from 'supertest'
import { Record, Release, Review } from '../../models/index.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb } from '../setup/db.js'
import { freshWorkflowDb, makePlant, makeRecord, makeSighting, makeSource, POINT } from '../setup/workflow.js'

const app = authApp()
const tokens = {}
const made = {}
const YES = [true, true, true, true]
const NEAR = { type: 'Point', coordinates: [120.505, 14.5] } // about 540 m east
const FAR = { type: 'Point', coordinates: [120.6, 14.5] } // about 11 km east

const call = (method, path, body, token) => {
  const req = request(app)[method](`/api/portal${path}`).set(bearer(token))
  return body ? req.send(body) : req
}
const admin = (method, path, body) => call(method, `/admin${path}`, body, tokens.admin)
const verifier = (method, path, body) => call(method, `/verifier${path}`, body, tokens.verifier)
const names = res => res.body.data.map(row => row.name)

beforeAll(async () => {
  await freshWorkflowDb()
  const people = {}
  for (const [name, role, displayName] of [['admin', 'super_admin', 'Admin Person'], ['verifier', 'admin', 'Verifier Person']]) {
    people[name] = await createUser({ role, displayName })
    tokens[name] = (await signIn(app, people[name])).token
  }

  const plant = (tagalogName, fields) => makePlant({ englishName: tagalogName, tagalogName, ...fields })
  const at = day => new Date(`2026-12-${day}T02:00:00Z`)
  made.draft = await plant('Draft Herb')
  made.waiting = await plant('Alpha Herb', { status: 'in_admin_review', submittedAt: at(10), stageEnteredAt: at(10) })
  made.older = await plant('Zulu Herb', { status: 'in_admin_review', submittedAt: at('02'), stageEnteredAt: at('02') })
  made.sent = await plant('Sent Herb', {
    status: 'in_verifier_review', isToxic: true, toxicParts: ['Leaf'], stageEnteredAt: at('05'),
  })
  made.returned = await plant('Returned Herb', {
    status: 'changes_requested', returnedByRole: 'admin', stageEnteredAt: at('08'),
  })
  made.approved = await plant('Approved Herb', { status: 'approved', stageEnteredAt: at('09') })
  made.published = await plant('Published Herb', { status: 'published' })

  made.record = await makeRecord({
    plantId: made.sent._id, status: 'in_verifier_review', municipality: 'Balanga', sourceType: 'GBIF',
  })
  made.sighting = await makeSighting({
    status: 'in_verifier_review', reportedPlantName: '=Formula Herb', matchedPlantId: made.sent._id,
  })
  await makeSighting({ matchedPlantId: made.sent._id })
  await makeSource({ checkStatus: 'problem_found' })
  await Release.create({
    version: '1.2.0', changelog: 'x', publishedBy: people.admin._id, publishedAt: at('01'), isLive: true,
  })
})
afterAll(disconnectDb)

describe('the Admin dashboard', () => {
  test('counts the catalog, what waits, and what needs attention', async () => {
    const { body } = await admin('get', '/dashboard')

    expect(body.plants).toEqual({
      total: 7,
      byStatus: {
        draft: 1, in_admin_review: 2, in_verifier_review: 1, changes_requested: 1, approved: 1, published: 1,
      },
    })
    expect(body.awaitingReview).toEqual({ catalog: 2, gis: 0, sightings: 1 })
    expect(body.live).toMatchObject({ version: '1.2.0', publishedByName: 'Admin Person' })
    expect(body.attention).toEqual({ changesRequested: 1, plantsWithoutLocation: 6, reportedSources: 1 })
    expect(body.approvedUnpublished).toBe(1)
    expect(body.recentActivity).toEqual(expect.any(Array))
  })
})

describe('the Admin review queue', () => {
  test('lists entries oldest first, with their stage and waiting since', async () => {
    const res = await admin('get', '/review-queue?view=catalog')

    expect(names(res)).toEqual(['Zulu Herb', 'Sent Herb', 'Returned Herb', 'Approved Herb', 'Alpha Herb'])
    expect(res.body.data[0]).toMatchObject({
      type: 'plant', stage: 'in_admin_review', submittedAt: '2026-12-02T02:00:00.000Z',
      since: '2026-12-02T02:00:00.000Z',
    })
    expect(res.body.meta.total).toBe(5)
  })

  test.each([
    ['stage=in_admin_review&sort=newest', ['Alpha Herb', 'Zulu Herb']],
    ['stage=in_admin_review&sort=plant', ['Alpha Herb', 'Zulu Herb']],
    ['q=zulu', ['Zulu Herb']],
    ['limit=1&page=2', ['Sent Herb']],
  ])('filters with %s', async (query, expected) => {
    expect(names(await admin('get', `/review-queue?view=catalog&${query}`))).toEqual(expected)
  })

  test('lists map records with their place', async () => {
    const res = await admin('get', '/review-queue?view=gis')

    expect(res.body.data).toEqual([expect.objectContaining({
      type: 'record', name: 'Sent Herb', place: 'Balanga, West Square', stage: 'in_verifier_review',
    })])
  })

  test('times a record from the step that moved it', async () => {
    const record = await makeRecord({ plantId: made.draft._id })

    await admin('post', `/records/${record._id}/transitions`, { action: 'submit' })
    const stored = await Record.findById(record._id)

    expect(stored.submittedAt).toBeInstanceOf(Date)
    expect(stored.stageEnteredAt).toEqual(stored.submittedAt)
    await Record.deleteOne({ _id: record._id })
  })
})

describe('the Verifier queue and dashboard', () => {
  test.each([
    ['catalog', ['Sent Herb']],
    ['gis', ['Sent Herb']],
    ['sightings', ['=Formula Herb']],
    ['admin', ['Returned Herb']],
  ])('has a %s view', async (view, expected) => {
    expect(names(await verifier('get', `/queue?view=${view}`))).toEqual(expected)
  })

  test('filters by toxic plants, source and name', async () => {
    expect(names(await verifier('get', '/queue?view=catalog&toxic=true'))).toEqual(['Sent Herb'])
    expect(names(await verifier('get', '/queue?view=admin&toxic=true'))).toEqual([])
    expect(names(await verifier('get', '/queue?view=gis&sourceType=iNaturalist'))).toEqual([])
    expect(names(await verifier('get', '/queue?view=catalog&q=nothing'))).toEqual([])
    expect((await verifier('get', '/queue?view=drafts')).status).toBe(400)
  })

  test('counts what is pending', async () => {
    const { body } = await verifier('get', '/dashboard')

    expect(body.pending).toEqual({ catalog: 1, gis: 1, sightings: 1 })
    expect(body.recent).toEqual([])
  })
})

describe('possible duplicate records', () => {
  test('are the same plant in the same town, or within a kilometre', async () => {
    const plantId = made.sent._id
    const near = await makeRecord({ plantId, location: NEAR, municipality: 'Orani' })
    const sameTown = await makeRecord({ plantId, location: FAR, municipality: 'balanga' })
    await makeRecord({ plantId, location: FAR, municipality: 'Orani' })
    await makeRecord({ plantId: made.draft._id, location: POINT })
    await makeRecord({ plantId, location: POINT, removedAt: new Date() })

    const res = await verifier('get', `/records/${made.record._id}/duplicates`)

    expect(res.body.data.map(row => row.id).sort()).toEqual([String(near._id), String(sameTown._id)].sort())
    expect(res.body.data.find(row => row.id === String(near._id)).metres).toBeGreaterThan(500)
    await Record.deleteMany({ _id: { $ne: made.record._id } })
  })
})

test('staff comment on an entry and a map record, the Verifier only on what was sent', async () => {
  const entry = `/entries/${made.sent._id}/comments`

  expect((await admin('post', `/plants/${made.sent._id}/comments`, { body: 'Sources added.' })).status).toBe(201)
  expect((await verifier('post', entry, { body: 'Seen.' })).status).toBe(201)
  expect((await verifier('post', `/entries/${made.draft._id}/comments`, { body: 'Early.' })).status).toBe(404)
  expect((await admin('post', `/records/${made.record._id}/comments`, { body: 'Town added.' })).status).toBe(201)
  expect((await verifier('post', `/records/${made.record._id}/comments`, { body: 'Seen.' })).status).toBe(201)
  expect((await verifier('get', `/entries/${made.sent._id}`)).body.comments.map(comment => comment.authorName))
    .toEqual(['Admin Person', 'Verifier Person'])
})

describe('the Verifier’s history', () => {
  beforeAll(async () => {
    await verifier('post', `/entries/${made.sent._id}/decision`, { decision: 'approve', checks: YES })
    await verifier('post', `/records/${made.record._id}/decision`,
      { decision: 'flag', reason: 'The town does not match the citation.' })
    await verifier('post', `/sightings/${made.sighting._id}/decision`,
      { decision: 'approve', checks: [true, true, true] })
  })

  test('lists past decisions, newest first', async () => {
    const res = await verifier('get', '/history')

    expect(res.body.data.map(row => [row.type, row.item, row.decision])).toEqual([
      ['Sighting', '=Formula Herb / West Square', 'approved'],
      ['Record', 'Sent Herb / West Square', 'flagged'],
      ['Entry', 'Sent Herb', 'approved'],
    ])
    expect(res.body.data[1]).toMatchObject({
      reviewerName: 'Verifier Person', note: 'The town does not match the citation.',
    })
    expect((await verifier('get', '/dashboard')).body.recent).toHaveLength(3)
  })

  test('filters by decision and name', async () => {
    expect((await verifier('get', '/history?decision=flagged')).body.meta.total).toBe(1)
    expect((await verifier('get', '/history?q=formula')).body.meta.total).toBe(1)
  })

  test('exports the filtered rows, with no formula a spreadsheet would run', async () => {
    const res = await verifier('get', '/history?format=csv')

    expect(res.headers['content-type']).toMatch(/^text\/csv/)
    expect(res.headers['content-disposition']).toContain('review-history.csv')
    const lines = res.text.trim().split('\r\n')
    expect(lines[0]).toBe('"Date","Reviewer","Type","Item","Decision","Note"')
    expect(lines).toHaveLength(4)
    expect(lines[1]).toContain('"\'=Formula Herb / West Square"')
  })

  test('leaves out a decision that was undone', async () => {
    await Review.updateOne({ decision: 'flagged' }, { undoneAt: new Date() })

    expect((await verifier('get', '/history')).body.meta.total).toBe(2)
  })
})
