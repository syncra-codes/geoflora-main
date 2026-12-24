// Map records, the Verifier's decisions, and the whole way to the public website.
import request from 'supertest'
import { Record, Review } from '../../models/index.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb } from '../setup/db.js'
import { freshWorkflowDb, makePlant, makeRecord, makeSource, POINT } from '../setup/workflow.js'

const app = authApp()
const tokens = {}
const YES = [true, true, true, true]
const EAST = { type: 'Point', coordinates: [122.5, 14.5] }
const SEA = { type: 'Point', coordinates: [130, 14.5] }

beforeAll(async () => {
  await freshWorkflowDb()
  const staff = {
    admin: { role: 'super_admin', displayName: 'Admin Person' },
    verifier: { role: 'admin', displayName: 'Verifier Person' },
    watcher: { role: 'admin', accessLevel: 'read_only' },
  }
  for (const [name, fields] of Object.entries(staff)) {
    tokens[name] = (await signIn(app, await createUser(fields))).token
  }
})
afterAll(disconnectDb)

const call = (method, path, body, token) => {
  const req = request(app)[method](`/api/portal${path}`).set(bearer(token))
  return body ? req.send(body) : req
}
const admin = (method, path, body) => call(method, `/admin${path}`, body, tokens.admin)
const verifier = (method, path, body, token = tokens.verifier) => call(method, `/verifier${path}`, body, token)

const entry = fields => ({ location: POINT, sourceLabel: 'Herbarium sheet', observationYear: 2024, confidence: 'high', ...fields })

describe('map records', () => {
  let plant

  beforeAll(async () => { plant = await makePlant({ englishName: 'Mapped' }) })

  test('take their province from the exact point', async () => {
    const res = await admin('post', '/records', entry({ plantId: String(plant._id), municipality: 'Balanga' }))

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      status: 'draft', sourceType: 'Manual', verificationFlag: 'unverified', location: POINT,
      province: { code: 'PH-AAA', name: 'West Square' }, plant: { englishName: 'Mapped' },
    })
    expect(res.body.checks.every(check => check.passed)).toBe(true)
  })

  test('can have a year, an uncertainty or a confidence taken out again', async () => {
    const record = await makeRecord({ observationYear: 2024, coordinateUncertaintyM: 50, confidence: 'high' })

    const res = await admin('patch', `/records/${record._id}`,
      { observationYear: null, coordinateUncertaintyM: null, confidence: null })

    expect(res.status).toBe(200)
    const saved = await Record.findById(record._id).lean()
    expect([saved.observationYear, saved.coordinateUncertaintyM, saved.confidence]).toEqual([undefined, undefined, undefined])
  })

  test.each([
    ['no point', { location: undefined }],
    ['a point outside Luzon', { location: SEA }],
    ['a plant that does not exist', { plantId: '0123456789abcdef01234567' }],
    ['a source that does not exist', { sourceId: '0123456789abcdef01234567' }],
    ['a chosen province', { provinceId: '0123456789abcdef01234567' }],
    ['a set verification', { verificationFlag: 'verified' }],
  ])('are refused with %s', async (_label, fields) => {
    const before = await Record.countDocuments()

    const res = await admin('post', '/records', entry({ plantId: String(plant._id), ...fields }))

    expect(res.status).toBe(400)
    expect(await Record.countDocuments()).toBe(before)
  })

  test('move province when the point moves, and reopen if they were approved', async () => {
    const record = await makeRecord({ status: 'approved' })

    const res = await admin('patch', `/records/${record._id}`, { location: EAST })

    expect(res.body).toMatchObject({ status: 'draft', province: { code: 'PH-BBB' }, location: EAST })
    expect(res.body.reviews.at(-1).decision).toBe('reopened')
  })

  test('are locked while the Verifier has them', async () => {
    const record = await makeRecord({ status: 'in_verifier_review' })

    expect((await admin('patch', `/records/${record._id}`, { municipality: 'x' })).body.error.code)
      .toBe('LOCKED_IN_REVIEW')
    expect((await admin('delete', `/records/${record._id}`)).status).toBe(409)
  })

  test('once deleted are gone from every list', async () => {
    const record = await makeRecord()

    expect((await admin('delete', `/records/${record._id}`)).status).toBe(204)

    expect((await Record.findById(record._id)).removedAt).toBeInstanceOf(Date)
    expect((await admin('get', `/records/${record._id}`)).status).toBe(404)
    expect((await admin('get', `/records?plantId=${record.plantId}`)).body.data).toEqual([])
  })

  test('are listed by plant and counted for the map screen', async () => {
    const counted = await makePlant({ englishName: 'Counted' })
    await makeRecord({ plantId: counted._id })
    await makeRecord({ plantId: counted._id, location: EAST })
    await makeRecord({ plantId: counted._id, location: EAST, removedAt: new Date() })

    const listed = await admin('get', `/records?plantId=${counted._id}`)
    const gis = await admin('get', '/gis/plants?q=counted')

    expect(listed.body.meta.total).toBe(2)
    expect(gis.body.data).toEqual([expect.objectContaining({ englishName: 'Counted', recordCount: 2, provinceCount: 2 })])
  })

  test('come with the list of provinces', async () => {
    const res = await admin('get', '/provinces')

    // Sorted by name: East, South, West.
    expect(res.body.data.map(province => province.code)).toEqual(['PH-BBB', 'PH-CCC', 'PH-AAA'])
    expect(res.body.data[0]).toHaveProperty('id')
  })
})

describe('the Verifier', () => {
  test('reads an entry that was sent over, but not a draft', async () => {
    const sent = await makePlant({ status: 'in_verifier_review' })
    const draft = await makePlant()

    const res = await verifier('get', `/entries/${sent._id}`)

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'in_verifier_review', sources: [expect.any(Object)] })
    expect((await verifier('get', `/entries/${draft._id}`)).status).toBe(404)
  })

  test('returns an entry with a reason', async () => {
    const plant = await makePlant({ status: 'in_verifier_review' })
    const path = `/entries/${plant._id}/decision`

    expect((await verifier('post', path, { decision: 'reject' })).status).toBe(400)
    const res = await verifier('post', path, { decision: 'request_changes', reason: 'The habitat is too vague.' })

    expect(res.body.status).toBe('changes_requested')
    expect((await verifier('get', `/entries/${plant._id}`)).status).toBe(200)
  })

  test('may look but not decide with a read-only account', async () => {
    const plant = await makePlant({ status: 'in_verifier_review' })

    const res = await verifier('post', `/entries/${plant._id}/decision`, { decision: 'approve', checks: YES }, tokens.watcher)

    expect(res.status).toBe(403)
    expect((await verifier('get', `/entries/${plant._id}`, undefined, tokens.watcher)).status).toBe(200)
  })

  test('flags a map record', async () => {
    const record = await makeRecord({ status: 'in_verifier_review' })

    expect((await verifier('get', `/records/${record._id}`)).body.location).toEqual(POINT)
    const res = await verifier('post', `/records/${record._id}/decision`,
      { decision: 'flag', reason: 'The point is in the wrong town.' })

    expect(res.body.status).toBe('changes_requested')
  })

  test('cannot use the Admin routes, nor the Admin these', async () => {
    const plant = await makePlant({ status: 'in_verifier_review' })

    expect((await call('get', `/admin/plants/${plant._id}`, undefined, tokens.verifier)).status).toBe(403)
    expect((await call('get', `/verifier/entries/${plant._id}`, undefined, tokens.admin)).status).toBe(403)
  })
})

test('a new entry and its record reach the public website', async () => {
  const source = await makeSource()
  const sourceId = String(source._id)
  const { body: plant } = await admin('post', '/plants', {
    englishName: 'Yerba Buena', tagalogName: 'Yerba Buena', scientificName: 'Mentha arvensis', partsUsed: ['Leaf'],
    summary: 'A mint.', description: 'A creeping herb.', habitat: 'Gardens.', isToxic: false,
    sourceLinks: [{ section: 'basic', sourceId }, { section: 'overview', sourceId }],
  })
  const { body: record } = await admin('post', '/records', entry({ plantId: plant.id, sourceId }))

  for (const [area, checked, id] of [['plants', 'entries', plant.id], ['records', 'records', record.id]]) {
    await admin('post', `/${area}/${id}/transitions`, { action: 'submit' })
    await admin('post', `/${area}/${id}/transitions`, { action: 'send_to_verifier', checks: YES })
    const decided = await verifier('post', `/${checked}/${id}/decision`, { decision: 'approve', checks: YES })
    expect(decided.body.status).toBe('approved')
  }
  // Publishing waits for the undo window, which this skips over.
  await Review.updateMany({}, { undoUntil: new Date(0) })

  const pending = (await admin('get', '/releases/pending')).body
  const items = pending.changes.filter(change => [plant.id, record.id].includes(change.id))
  const published = await admin('post', '/releases/publish',
    { version: '1.0.0', changelog: 'First.', items: items.map(({ type, id }) => ({ type, id })) })

  expect(published.status).toBe(201)
  const shown = await request(app).get(`/api/public/plants/${plant.slug}`)
  const pins = await request(app).get(`/api/public/map/pins?plant=${plant.slug}`)
  expect(shown.body).toMatchObject({ englishName: 'Yerba Buena' })
  expect(pins.body.meta.total).toBe(1)
})
