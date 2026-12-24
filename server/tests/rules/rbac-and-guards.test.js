import request from 'supertest'
import { assertCanChangeAccount, assertCanCreateAccount } from '../../services/accountGuards.js'
import { User } from '../../models/index.js'
import { PASSWORD, authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb, freshDb } from '../setup/db.js'

const app = authApp()

beforeAll(freshDb)
afterAll(disconnectDb)

const tokenFor = async fields => (await signIn(app, await createUser(fields))).token

describe('portal role boundaries', () => {
  // No admin or verifier routes exist yet, so a request that gets through ends in 404.
  const call = (method, path, token) =>
    request(app)[method](`/api/portal/${path}`).set(token ? bearer(token) : {})

  test.each([
    ['get', 'admin/plants'],
    ['post', 'admin/accounts'],
    ['get', 'verifier/reviews'],
    ['post', 'verifier/reviews'],
  ])('%s /api/portal/%s needs a sign-in', async (method, path) => {
    expect((await call(method, path)).status).toBe(401)
  })

  test('keeps Verifiers out of Admin routes and Admins out of Verifier routes', async () => {
    const verifier = await tokenFor({ role: 'admin' })
    const admin = await tokenFor({ role: 'super_admin' })

    expect((await call('get', 'admin/plants', verifier)).body.error.code).toBe('FORBIDDEN')
    expect((await call('get', 'verifier/reviews', admin)).body.error.code).toBe('FORBIDDEN')
    expect((await call('get', 'admin/nothing-here', admin)).status).toBe(404)
    expect((await call('get', 'verifier/reviews', verifier)).status).toBe(404)
  })

  test('checks the account, not only the role in the token', async () => {
    const user = await createUser({ role: 'super_admin' })
    const { token } = await signIn(app, user)
    await User.updateOne({ _id: user._id }, { role: 'admin' })

    expect((await call('get', 'admin/plants', token)).status).toBe(403)
  })

  test.each(['post', 'put', 'patch', 'delete'])('refuses a %s from a read-only account', async method => {
    const viewer = await tokenFor({ accessLevel: 'read_only' })

    expect((await call('get', 'verifier/reviews', viewer)).status).toBe(404)
    const res = await call(method, 'verifier/reviews', viewer)
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('READ_ONLY_ACCESS')
  })

  test('lets a read-only account manage its own password and devices', async () => {
    const viewer = await tokenFor({ accessLevel: 'read_only' })

    expect((await call('post', 'auth/sessions/revoke-others', viewer)).status).toBe(204)
    const res = await call('post', 'auth/change-password', viewer)
      .send({ currentPassword: PASSWORD, newPassword: 'My-own-pass-2' })
    expect(res.status).toBe(200)
  })
})

describe('staff account guards', () => {
  const owner = () => createUser({ role: 'super_admin', isOwner: true })
  const admin = () => createUser({ role: 'super_admin' })
  const verifier = () => createUser({ role: 'admin' })
  const refused = (status, code) => expect.objectContaining({ status, code })

  beforeEach(() => User.deleteMany({}))

  test('lets an Admin create and change a Verifier', async () => {
    const actor = await admin()

    expect(() => assertCanCreateAccount(actor, 'admin')).not.toThrow()
    await expect(assertCanChangeAccount(actor, await verifier(), { status: 'disabled' })).resolves.toBeUndefined()
  })

  test('lets only the owner create or change an Admin', async () => {
    const actor = await admin()
    const target = await admin()

    expect(() => assertCanCreateAccount(actor, 'super_admin')).toThrow(refused(403, 'FORBIDDEN'))
    await expect(assertCanChangeAccount(actor, target, { status: 'disabled' })).rejects.toEqual(refused(403, 'FORBIDDEN'))
    await expect(assertCanChangeAccount(actor, await verifier(), { role: 'super_admin' }))
      .rejects.toEqual(refused(403, 'FORBIDDEN'))
    const boss = await owner()
    expect(() => assertCanCreateAccount(boss, 'super_admin')).not.toThrow()
    await expect(assertCanChangeAccount(boss, target, { status: 'disabled' })).resolves.toBeUndefined()
  })

  test('gives Verifiers no account rights', async () => {
    const actor = await verifier()

    expect(() => assertCanCreateAccount(actor, 'admin')).toThrow(refused(403, 'FORBIDDEN'))
    await expect(assertCanChangeAccount(actor, await verifier(), {})).rejects.toEqual(refused(403, 'FORBIDDEN'))
  })

  test.each([
    ['disabled', { status: 'disabled' }],
    ['demoted', { role: 'admin' }],
    ['made read-only', { accessLevel: 'read_only' }],
  ])('never lets the owner be %s', async (_name, changes) => {
    const actor = await owner()

    await expect(assertCanChangeAccount(actor, actor, changes)).rejects.toEqual(refused(403, 'FORBIDDEN'))
  })

  test('keeps at least one active Admin who can make changes', async () => {
    const boss = await createUser({ role: 'super_admin', isOwner: true, status: 'disabled' })
    const last = await admin()

    await expect(assertCanChangeAccount(boss, last, { status: 'disabled' }))
      .rejects.toEqual(refused(409, 'LAST_SUPER_ADMIN'))
    await admin()
    await expect(assertCanChangeAccount(boss, last, { status: 'disabled' })).resolves.toBeUndefined()
  })

  test('does not let an Admin rename themselves', async () => {
    const actor = await owner()

    await expect(assertCanChangeAccount(actor, actor, { displayName: 'New Name' }))
      .rejects.toEqual(refused(403, 'FORBIDDEN'))
    await expect(assertCanChangeAccount(actor, actor, { displayName: actor.displayName })).resolves.toBeUndefined()
  })
})
