import { CredentialRequest, SavedPlant, Session, User } from '../../models/index.js'
import { disconnectDb, freshDb, newId } from '../setup/db.js'

beforeAll(freshDb)
afterAll(disconnectDb)

const user = (over = {}) => ({
  email: 'verifier@example.test', displayName: 'Verifier', role: 'admin', passwordHash: 'hash', ...over,
})

describe('users', () => {
  test('lowercases the email, starts invited and never serializes the password hash', async () => {
    const saved = await User.create(user({ email: '  Person@Example.TEST ' }))

    expect(saved.email).toBe('person@example.test')
    expect(saved.status).toBe('invited')
    expect(saved.accessLevel).toBe('read_write')
    expect(saved.tokenVersion).toBe(0)
    expect(saved.toJSON()).not.toHaveProperty('passwordHash')
    expect((await User.findById(saved._id)).passwordHash).toBeUndefined()
  })

  test.each([
    ['role', { role: 'Conservationist' }],
    ['status', { status: 'banned' }],
    ['accessLevel', { accessLevel: 'owner' }],
    ['email', { email: 'not-an-email' }],
    ['isOwner', { role: 'admin', isOwner: true }],
  ])('rejects a bad %s', async (path, over) => {
    await expect(new User(user(over)).validate()).rejects.toMatchObject({ errors: { [path]: expect.anything() } })
  })

  test('accepts an owner Super Admin', async () => {
    await expect(new User(user({ role: 'super_admin', isOwner: true })).validate()).resolves.toBeUndefined()
  })

  test('needs a password hash once the account is active', async () => {
    await expect(new User(user({ passwordHash: undefined, status: 'active' })).validate()).rejects.toThrow('passwordHash')
    await expect(new User(user({ passwordHash: undefined })).validate()).resolves.toBeUndefined()
  })

  test('rejects a duplicate email', async () => {
    await User.create(user({ email: 'twice@example.test' }))
    await expect(User.create(user({ email: 'TWICE@example.test' }))).rejects.toMatchObject({ code: 11000 })
  })
})

test('sessions expire on their own and token hashes are unique', async () => {
  const indexes = await Session.collection.indexes()
  expect(indexes).toEqual(expect.arrayContaining([
    expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }),
    expect.objectContaining({ key: { refreshTokenHash: 1 }, unique: true }),
    expect.objectContaining({ key: { userId: 1, revokedAt: 1 } }),
  ]))
})

test('a plant is saved once per account', async () => {
  const pair = { userId: newId(), plantId: newId() }
  await SavedPlant.create(pair)
  await expect(SavedPlant.create(pair)).rejects.toMatchObject({ code: 11000 })
})

test('a returned credential request needs a note', async () => {
  const request = { userId: newId(), profession: 'Botanist', reason: 'New post' }
  await expect(new CredentialRequest(request).validate()).resolves.toBeUndefined()
  await expect(new CredentialRequest({ ...request, status: 'returned' }).validate()).rejects.toThrow('returnNote')
})
