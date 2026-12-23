import { jest } from '@jest/globals'
import bcrypt from 'bcryptjs'
import { Session, User } from '../../models/index.js'
import { seedTestAccounts } from '../../scripts/seed-test-accounts.js'
import { createUser } from '../setup/auth.js'
import { disconnectDb, freshDb, newId } from '../setup/db.js'
import { testUri } from '../setup/testDb.js'

// Six full-strength password hashes a run are slow on a small CPU.
jest.setTimeout(60_000)

const local = { nodeEnv: 'development', mongodbUri: testUri }

beforeAll(freshDb)
afterAll(disconnectDb)
beforeEach(() => User.deleteMany({}))

const byEmail = email => User.findOne({ email }).select('+passwordHash')

test('creates one account for each state a sign-in can be in', async () => {
  const accounts = await seedTestAccounts(local)
  const users = await User.find().sort({ email: 1 })

  expect(users.map(user => [user.email, user.role, user.status, user.isOwner, user.accessLevel])).toEqual([
    ['admin@geoflora.test', 'super_admin', 'active', false, 'read_write'],
    ['disabled@geoflora.test', 'admin', 'disabled', false, 'read_write'],
    ['newverifier@geoflora.test', 'admin', 'invited', false, 'read_write'],
    ['superadmin@geoflora.test', 'super_admin', 'active', true, 'read_write'],
    ['verifier@geoflora.test', 'admin', 'active', false, 'read_write'],
    ['viewer@geoflora.test', 'admin', 'active', false, 'read_only'],
  ])
  for (const { email, password } of accounts) {
    expect(await bcrypt.compare(password, (await byEmail(email)).passwordHash)).toBe(true)
  }
  expect(new Set(accounts.map(account => account.password)).size).toBe(6)
  expect((await byEmail('newverifier@geoflora.test')).mustChangePassword).toBe(true)
})

test('can run again: new passwords, the same accounts, old sign-ins ended', async () => {
  const first = await seedTestAccounts(local)
  const { _id } = await byEmail('verifier@geoflora.test')
  await Session.create({ userId: _id, refreshTokenHash: String(newId()), expiresAt: new Date(Date.now() + 60_000) })
  const second = await seedTestAccounts(local)

  expect(await User.countDocuments()).toBe(6)
  expect(second.map(account => account.password)).not.toEqual(first.map(account => account.password))
  expect(await Session.countDocuments({ userId: _id, revokedAt: null })).toBe(0)
})

test('leaves a real owner in charge', async () => {
  const owner = await createUser({ email: 'real.owner@example.com', role: 'super_admin', isOwner: true })
  const accounts = await seedTestAccounts(local)

  expect((await byEmail('superadmin@geoflora.test'))).toBeNull()
  expect(accounts).toHaveLength(5)
  expect((await User.findById(owner._id).select('+passwordHash')).passwordHash).toBe(owner.passwordHash)
})

test.each([
  ['a database on another machine', { ...local, mongodbUri: 'mongodb+srv://cluster.example.net/geoflora' }],
  ['production', { ...local, nodeEnv: 'production' }],
])('refuses to run against %s', async (_name, settings) => {
  await expect(seedTestAccounts(settings)).rejects.toThrow('Refusing')
  expect(await User.countDocuments()).toBe(0)
})
