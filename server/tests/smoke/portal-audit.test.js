import request from 'supertest'
import { AuditLog } from '../../models/index.js'
import { recordAudit } from '../../services/audit.service.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb, newId } from '../setup/db.js'
import { freshWorkflowDb, makePlant, makeSighting } from '../setup/workflow.js'

const app = authApp()
const signedIn = async fields => {
  const user = await createUser(fields)
  const { token } = await signIn(app, user)
  return { user, token }
}
const logs = (token, query = {}) => request(app).get('/api/portal/admin/audit-logs').set(bearer(token)).query(query)

let admin
let verifier
let plantId

beforeAll(async () => {
  await freshWorkflowDb()
  admin = await signedIn({ role: 'super_admin', displayName: 'Admin Person' })
  verifier = await signedIn({ role: 'admin', displayName: 'Verifier Person' })
  plantId = newId()
})
afterAll(disconnectDb)

describe('recording an entry', () => {
  test('copies the actor and drops passwords and tokens at any depth', async () => {
    const entry = await recordAudit({
      actor: admin.user,
      action: 'account.create',
      targetType: 'user',
      targetId: newId(),
      summary: 'Created an account',
      metadata: { temporaryPassword: 'a', nested: [{ token: 'b', kept: 1 }], passwordHash: 'c', when: new Date(0) },
    })

    expect(entry).toMatchObject({ actorName: 'Admin Person', actorRole: 'super_admin' })
    expect(entry.metadata).toEqual({ nested: [{ kept: 1 }], when: new Date(0) })
  })
})

describe('GET /api/portal/admin/audit-logs', () => {
  const at = (action, createdAt, extra = {}) => ({
    actorId: admin.user._id, actorName: 'Admin Person', actorRole: 'super_admin',
    action, targetType: 'plant', targetId: plantId, summary: action, createdAt: new Date(createdAt), ...extra,
  })

  beforeAll(async () => {
    await AuditLog.collection.deleteMany({})
    await AuditLog.collection.insertMany([
      // 23:30 on the 22nd and 00:30 on the 23rd, Philippine time.
      at('plant.submit', '2026-12-22T15:30:00Z'),
      at('plant.approve', '2026-12-22T16:30:00Z', {
        actorId: verifier.user._id, actorName: 'Verifier Person', actorRole: 'admin',
      }),
      at('record.submit', '2026-12-24T04:00:00Z', { targetType: 'record' }),
    ])
  })

  const actions = res => res.body.data.map(entry => entry.action)

  test('lists the newest first with the paging totals', async () => {
    const res = await logs(admin.token)

    expect(res.status).toBe(200)
    expect(actions(res)).toEqual(['record.submit', 'plant.approve', 'plant.submit'])
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 3 })
    expect(res.body.data[1]).toEqual({
      id: expect.any(String),
      actorId: String(verifier.user._id),
      actorName: 'Verifier Person',
      actorRole: 'admin',
      action: 'plant.approve',
      targetType: 'plant',
      targetId: String(plantId),
      summary: 'plant.approve',
      createdAt: '2026-12-22T16:30:00.000Z',
    })
  })

  test('filters by person, action and kind of item', async () => {
    expect(actions(await logs(admin.token, { actorId: String(verifier.user._id) }))).toEqual(['plant.approve'])
    expect(actions(await logs(admin.token, { action: 'plant.submit' }))).toEqual(['plant.submit'])
    expect(actions(await logs(admin.token, { targetType: 'record' }))).toEqual(['record.submit'])
  })

  test('reads a plain date as a whole day in the Philippines', async () => {
    expect(actions(await logs(admin.token, { dateTo: '2026-12-22' }))).toEqual(['plant.submit'])
    expect(actions(await logs(admin.token, { dateFrom: '2026-12-23', dateTo: '2026-12-23' }))).toEqual(['plant.approve'])
  })

  test('pages through the entries', async () => {
    const res = await logs(admin.token, { page: 2, limit: 2 })

    expect(actions(res)).toEqual(['plant.submit'])
    expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 3 })
  })

  test.each([
    { limit: 101 }, { page: 0 }, { dateFrom: 'yesterday' }, { dateTo: '2026-02-30' },
    { actorId: 'me' }, { 'action[$ne]': 'x' }, { sort: 'actorName' },
  ])('refuses the filter %o', async query => {
    const res = await logs(admin.token, query)

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })

  test('is for Admins only, including read-only ones', async () => {
    const viewer = await signedIn({ role: 'super_admin', accessLevel: 'read_only' })

    expect((await request(app).get('/api/portal/admin/audit-logs')).status).toBe(401)
    expect((await logs(verifier.token)).status).toBe(403)
    expect((await logs(viewer.token)).status).toBe(200)
  })

  test('has no way to change or delete an entry', async () => {
    const entry = await AuditLog.findOne()
    const url = `/api/portal/admin/audit-logs/${entry._id}`

    for (const method of ['patch', 'put', 'delete']) {
      expect((await request(app)[method](url).set(bearer(admin.token))).status).toBe(404)
    }
  })
})

describe('POST /api/portal/verifier/decisions/:reviewId/undo', () => {
  const undo = (token, reviewId) =>
    request(app).post(`/api/portal/verifier/decisions/${reviewId}/undo`).set(bearer(token))
  const decide = async () => {
    const sighting = await makeSighting({ status: 'in_verifier_review' })
    const { transition } = await import('../../services/workflow.service.js')
    return transition({ type: 'sighting', id: String(sighting._id), action: 'keep_unverified', actor: verifier.user })
  }

  test('undoes the Verifier’s own decision', async () => {
    const { reviewId, id } = await decide()

    const res = await undo(verifier.token, reviewId)

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ type: 'sighting', id, status: 'in_verifier_review' })
  })

  test('is closed to Admins, read-only Verifiers and signed-out callers', async () => {
    const { reviewId } = await decide()
    const viewer = await signedIn({ role: 'admin', accessLevel: 'read_only' })

    expect((await undo(admin.token, reviewId)).status).toBe(403)
    expect((await undo(viewer.token, reviewId)).body.error.code).toBe('READ_ONLY_ACCESS')
    expect((await request(app).post(`/api/portal/verifier/decisions/${reviewId}/undo`)).status).toBe(401)
    expect((await undo(verifier.token, String((await makePlant())._id))).status).toBe(404)
  })
})
