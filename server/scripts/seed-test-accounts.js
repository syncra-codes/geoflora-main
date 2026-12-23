// Local accounts for trying the sign-in by hand, one for each state it can be in.
// Passwords are new on every run and go to server/test-accounts.local.txt, which Git ignores.
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { connectDb, disconnectDb, isLocalMongoUri } from '../config/db.js'
import { config } from '../config/index.js'
import { User } from '../models/index.js'
import { hashPassword } from '../services/passwords.js'
import { revokeSessions } from '../services/sessions.js'

const PASSWORD_FILE = new URL('../test-accounts.local.txt', import.meta.url)

const account = (name, displayName, role, fields = {}) => ({
  email: `${name}@geoflora.test`,
  displayName,
  role,
  isOwner: false,
  accessLevel: 'read_write',
  status: 'active',
  mustChangePassword: false,
  ...fields,
})

const ACCOUNTS = [
  account('superadmin', 'Test Super Admin', 'super_admin', { isOwner: true }),
  account('admin', 'Test Admin', 'super_admin'),
  account('verifier', 'Test Verifier', 'admin', { profession: 'Botanist' }),
  account('viewer', 'Test Read-only Verifier', 'admin', { accessLevel: 'read_only' }),
  account('newverifier', 'Test New Verifier', 'admin', { status: 'invited', mustChangePassword: true }),
  account('disabled', 'Test Disabled Verifier', 'admin', { status: 'disabled' }),
]

export async function seedTestAccounts({ nodeEnv, mongodbUri }) {
  if (nodeEnv === 'production') throw new Error('Refusing to add test accounts: NODE_ENV is production.')
  if (!isLocalMongoUri(mongodbUri)) throw new Error('Refusing to add test accounts: MONGODB_URI is not a local database.')

  const realOwner = await User.exists({ isOwner: true, email: { $not: /@geoflora\.test$/ } })
  const created = []
  for (const fields of ACCOUNTS) {
    if (fields.isOwner && realOwner) continue
    const password = `Gf-${randomBytes(9).toString('base64url')}7`
    const user = await User.findOne({ email: fields.email }) ?? new User()
    user.set({ ...fields, passwordHash: await hashPassword(password), tokenVersion: (user.tokenVersion ?? 0) + 1 })
    await user.save()
    await revokeSessions(user._id)
    created.push({ name: fields.displayName, email: fields.email, password })
  }
  return created
}

const describe = accounts => [
  'GeoFlora test accounts. Local database only. Do not commit or share this file.',
  '',
  ...accounts.map(({ name, email, password }) => `${name}\n  email:    ${email}\n  password: ${password}\n`),
].join('\n')

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await connectDb(config.mongodbUri)
    writeFileSync(PASSWORD_FILE, describe(await seedTestAccounts(config)))
    console.log(`Test accounts ready. Emails and passwords are in ${fileURLToPath(PASSWORD_FILE)}`)
  } catch (error) {
    console.error(`Test accounts failed. ${error.message}`)
    process.exitCode = 1
  } finally {
    await disconnectDb()
  }
}
