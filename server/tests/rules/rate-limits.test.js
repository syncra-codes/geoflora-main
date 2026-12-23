import request from 'supertest'
import { PASSWORD, authApp, createUser } from '../setup/auth.js'
import { disconnectDb, freshDb } from '../setup/db.js'

beforeAll(freshDb)
afterAll(disconnectDb)

const limited = limits => authApp({ rateLimits: { windowMs: 60_000, perEmail: 100, perIp: 100, ...limits } })
const login = (app, email, password = 'Not-the-one-1') =>
  request(app).post('/api/portal/auth/login').send({ email, password })

test('pauses an email after repeated wrong passwords, and only that email', async () => {
  const app = limited({ perEmail: 2 })
  const user = await createUser()
  const other = await createUser()

  expect((await login(app, user.email)).status).toBe(401)
  expect((await login(app, user.email.toUpperCase())).status).toBe(401)
  const res = await login(app, user.email, PASSWORD)

  expect(res.status).toBe(429)
  expect(res.body.error.code).toBe('TOO_MANY_ATTEMPTS')
  expect((await login(app, other.email, PASSWORD)).status).toBe(200)
})

test('pauses an address that keeps guessing at different emails', async () => {
  const app = limited({ perIp: 2 })

  await login(app, 'one@geoflora.test')
  await login(app, 'two@geoflora.test')

  expect((await login(app, 'three@geoflora.test')).status).toBe(429)
})

test('does not count successful sign-ins', async () => {
  const app = limited({ perEmail: 2, perIp: 2 })
  const user = await createUser()

  for (let attempt = 0; attempt < 4; attempt++) {
    expect((await login(app, user.email, PASSWORD)).status).toBe(200)
  }
})

test.each(['refresh', 'setup-password'])('limits failed calls to %s', async path => {
  const app = limited({ perIp: 2 })
  const call = () => request(app).post(`/api/portal/auth/${path}`).send({})

  await call()
  await call()

  expect((await call()).status).toBe(429)
})
