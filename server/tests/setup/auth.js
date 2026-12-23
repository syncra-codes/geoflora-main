// Shared by the sign-in tests: an app with test secrets, and accounts to sign in with.
import bcrypt from 'bcryptjs'
import request from 'supertest'
import { createApp } from '../../app.js'
import { config } from '../../config/index.js'
import { User } from '../../models/index.js'

export const PASSWORD = 'Sample-pass-1'

export const settings = {
  ...config,
  jwtAccessSecret: 'test-access-secret',
  jwtRefreshSecret: 'test-refresh-secret',
}

export const authApp = (overrides = {}) => createApp({ ...settings, ...overrides })

let accounts = 0

export async function createUser(fields = {}) {
  accounts += 1
  return User.create({
    email: `person${accounts}@geoflora.test`,
    displayName: `Person ${accounts}`,
    role: 'admin',
    status: 'active',
    // A low cost keeps the tests quick; sign-in reads the cost from the hash.
    passwordHash: await bcrypt.hash(PASSWORD, 4),
    ...fields,
  })
}

export const cookieFrom = res => res.headers['set-cookie']?.[0].split(';')[0]

export async function signIn(app, user, password = PASSWORD) {
  const res = await request(app).post('/api/portal/auth/login').send({ email: user.email, password })
  return { res, token: res.body.accessToken, cookie: cookieFrom(res) }
}

export const bearer = token => ({ Authorization: `Bearer ${token}` })
