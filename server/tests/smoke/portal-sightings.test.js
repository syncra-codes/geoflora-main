// Crowd sightings: Admin triage, then the Verifier's decision.
import request from 'supertest'
import { Comment, Sighting } from '../../models/index.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb, newId } from '../setup/db.js'
import { freshWorkflowDb, makePlant, makeRecord, makeSighting, POINT } from '../setup/workflow.js'

const app = authApp()
const tokens = {}
const YES = [true, true, true, true]
const EAST = { type: 'Point', coordinates: [122.5, 14.5] }
const MISSING = '0123456789abcdef01234567'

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
const ids = res => res.body.data.map(row => row.id)

describe('Admin triage', () => {
  const triage = (id, body) => admin('post', `/sightings/${id}/triage`, body)

  test('lists what was sent, newest first', async () => {
    const first = await makeSighting({ reportedPlantName: 'Triage A' })
    const second = await makeSighting({ reportedPlantName: 'Triage B' })

    const res = await admin('get', '/sightings?status=submitted&q=triage')

    expect(ids(res)).toEqual([String(second._id), String(first._id)])
    expect(res.body.data[0]).toMatchObject({
      reportedPlantName: 'Triage B', status: 'submitted', province: { code: 'PH-AAA' }, submitter: 'User 0142',
    })
  })

  test('shows the photo, the exact point, records nearby and the sender’s history, never who they are', async () => {
    const userId = newId()
    const plant = await makePlant()
    await makeRecord({ plantId: plant._id })
    await makeRecord({ plantId: plant._id, location: EAST })
    await makeSighting({ userId })
    const sighting = await makeSighting({ userId, matchedPlantId: plant._id, submitterNote: 'By the barangay hall.' })

    const res = await admin('get', `/sightings/${sighting._id}`)

    expect(res.body).toMatchObject({
      location: POINT, submitterNote: 'By the barangay hall.', submitter: 'User 0142', earlierSightings: 1,
      matchedPlant: { id: String(plant._id) }, nearby: { count: 1, nearestMetres: 0 },
    })
    expect(res.body.imageUrl).toBe(`/api/media/${sighting.imageFileId}`)
    expect(JSON.stringify(res.body)).not.toContain(String(userId))
  })

  test('matches a sighting to a plant before sending it on', async () => {
    const sighting = await makeSighting({ matchedPlantId: undefined })
    const plant = await makePlant()

    expect((await triage(sighting._id, { decision: 'approve', checks: YES })).body.error.details[0].field)
      .toBe('matchedPlantId')
    expect((await admin('patch', `/sightings/${sighting._id}`, { matchedPlantId: MISSING })).status).toBe(400)
    const matched = await admin('patch', `/sightings/${sighting._id}`, { matchedPlantId: String(plant._id) })
    expect(matched.body.matchedPlant.id).toBe(String(plant._id))

    const res = await triage(sighting._id, { decision: 'approve', checks: YES })

    expect(res.body.status).toBe('in_verifier_review')
    expect((await admin('patch', `/sightings/${sighting._id}`, { matchedPlantId: String(plant._id) })).status).toBe(409)
  })

  test.each([['return', 'returned'], ['reject', 'rejected']])('can %s it with a note', async (decision, status) => {
    const sighting = await makeSighting()

    expect((await triage(sighting._id, { decision, note: 'short' })).status).toBe(400)
    const res = await triage(sighting._id, { decision, note: 'The photo is too blurred to use.' })

    expect(res.body.status).toBe(status)
    expect(await Sighting.findById(sighting._id)).toMatchObject({ triageNote: 'The photo is too blurred to use.' })
  })

  test('may leave comments', async () => {
    const sighting = await makeSighting()

    const res = await admin('post', `/sightings/${sighting._id}/comments`, { body: 'Ask about the leaves.' })

    expect(res.status).toBe(201)
    expect((await admin('get', `/sightings/${sighting._id}`)).body.comments)
      .toEqual([expect.objectContaining({ body: 'Ask about the leaves.', authorName: 'Admin Person' })])
    expect((await admin('post', `/sightings/${sighting._id}/comments`, { body: ' ' })).status).toBe(400)
    expect((await admin('post', `/sightings/${MISSING}/comments`, { body: 'x' })).status).toBe(404)
  })
})

describe('the Verifier', () => {
  const sent = fields => makeSighting({ status: 'in_verifier_review', ...fields })
  const decide = (id, body, token) => verifier('post', `/sightings/${id}/decision`, body, token)

  test('sees sightings only after triage', async () => {
    const waiting = await sent({ reportedPlantName: 'Seen Waiting' })
    const verified = await makeSighting({ status: 'approved', reportedPlantName: 'Seen Verified' })
    const fresh = await makeSighting({ reportedPlantName: 'Seen Fresh' })

    const res = await verifier('get', '/sightings?q=seen')

    expect(ids(res)).toEqual([String(verified._id), String(waiting._id)])
    expect(res.body.data.map(row => row.tier)).toEqual([2, 1])
    expect((await verifier('get', `/sightings/${fresh._id}`)).status).toBe(404)
    expect((await verifier('get', `/sightings/${waiting._id}`)).body.location).toEqual(POINT)
  })

  test('approves with three checks, and can take it back', async () => {
    const sighting = await sent()

    expect((await decide(sighting._id, { decision: 'approve', checks: YES })).status).toBe(400)
    const res = await decide(sighting._id, { decision: 'approve', checks: [true, true, true] })

    expect(res.body.status).toBe('approved')
    const undone = await verifier('post', `/decisions/${res.body.reviewId}/undo`, {})
    expect(undone.body.status).toBe('in_verifier_review')
  })

  test.each([
    ['keep_unverified', {}, 'kept_unverified'],
    ['reject', { reason: 'This is a different plant.' }, 'rejected'],
  ])('can %s', async (decision, extra, status) => {
    const sighting = await sent()

    const res = await decide(sighting._id, { decision, ...extra })

    expect(res.body.status).toBe(status)
  })

  test('comments on what was sent, unless the account is read only', async () => {
    const sighting = await sent()
    const fresh = await makeSighting()
    const path = id => `/sightings/${id}/comments`

    expect((await verifier('post', path(sighting._id), { body: 'Leaf matches.' })).status).toBe(201)
    expect((await verifier('post', path(fresh._id), { body: 'Too early.' })).status).toBe(404)
    expect((await verifier('post', path(sighting._id), { body: 'No.' }, tokens.watcher)).status).toBe(403)
    expect(await Comment.countDocuments({ targetId: sighting._id })).toBe(1)
  })

  test('counts verified sightings per plant and province', async () => {
    const plant = await makePlant({ englishName: 'Counted Leaf', tagalogName: 'Counted Leaf' })
    const verified = { status: 'approved', matchedPlantId: plant._id }
    await makeSighting(verified)
    await makeSighting(verified)
    await makeSighting({ ...verified, location: EAST })
    await makeSighting({ ...verified, status: 'kept_unverified' })

    const one = await verifier('get', `/sightings/counts/${plant._id}`)
    const all = await verifier('get', '/sightings/counts')

    expect(one.body).toEqual({
      plantId: String(plant._id), plantName: 'Counted Leaf', total: 3,
      provinces: [
        { id: expect.any(String), name: 'East Square', total: 1 },
        { id: expect.any(String), name: 'West Square', total: 2 },
      ],
    })
    expect(all.body.data).toContainEqual(one.body)
    expect((await verifier('get', `/sightings/counts/${MISSING}`)).status).toBe(404)
  })
})
