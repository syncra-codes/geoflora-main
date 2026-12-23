import jwt from 'jsonwebtoken'
import request from 'supertest'
import { Session, User } from '../../models/index.js'
import { PASSWORD, authApp, bearer, cookieFrom, createUser, settings, signIn } from '../setup/auth.js'
import { disconnectDb, freshDb } from '../setup/db.js'

const app = authApp()

beforeAll(freshDb)
afterAll(disconnectDb)

const post = (path, body, headers = {}) =>
  request(app).post(`/api/portal/auth/${path}`).set(headers).send(body)
const me = token => request(app).get('/api/portal/auth/me').set(bearer(token))
const refresh = cookie => request(app).post('/api/portal/auth/refresh').set('Cookie', cookie)

describe('signing in', () => {
  test('returns an access token, the profile and both expiry times', async () => {
    const user = await createUser({ role: 'super_admin', profession: 'Botanist' })
    const { res } = await signIn(app, user)

    expect(res.status).toBe(200)
    expect(res.body.accessToken).toEqual(expect.any(String))
    expect(res.body.user).toEqual({
      id: String(user._id),
      email: user.email,
      displayName: user.displayName,
      role: 'super_admin',
      isOwner: false,
      accessLevel: 'read_write',
      profession: 'Botanist',
      status: 'active',
    })
    const untilAccess = new Date(res.body.accessExpiresAt) - Date.now()
    const untilSession = new Date(res.body.sessionExpiresAt) - Date.now()
    expect(untilAccess).toBeGreaterThan(14 * 60_000)
    expect(untilAccess).toBeLessThanOrEqual(15 * 60_000)
    expect(untilSession).toBeGreaterThan(6.9 * 86_400_000)
    expect((await User.findById(user._id)).lastLoginAt).toBeInstanceOf(Date)
  })

  test('tells browsers and proxies not to keep the response', async () => {
    const { res } = await signIn(app, await createUser())

    expect(res.headers['cache-control']).toBe('no-store')
  })

  test('keeps the refresh token in an HttpOnly cookie for the sign-in routes only', async () => {
    const { res } = await signIn(app, await createUser())
    const cookie = res.headers['set-cookie'][0]

    expect(cookie).toMatch(/^gf_refresh=/)
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Path=/api/portal/auth')
    expect(cookie).not.toContain('Secure')
    expect(JSON.stringify(res.body)).not.toContain(cookieFrom(res).split('=')[1])
  })

  test('marks the cookie Secure in production', async () => {
    const user = await createUser()
    const { res } = await signIn(authApp({ nodeEnv: 'production' }), user)

    expect(res.headers['set-cookie'][0]).toContain('Secure')
  })

  test('stores only a hash of the refresh token', async () => {
    const user = await createUser()
    const { cookie } = await signIn(app, user)
    const session = await Session.findOne({ userId: user._id })

    expect(cookie).not.toContain(session.refreshTokenHash)
    expect(session.refreshTokenHash).toMatch(/^[a-f0-9]{64}$/)
  })

  test('accepts the email in any case', async () => {
    const user = await createUser()
    const res = await post('login', { email: user.email.toUpperCase(), password: PASSWORD })

    expect(res.status).toBe(200)
  })

  test('answers a wrong password and an unknown email the same way', async () => {
    const user = await createUser()
    const wrong = await post('login', { email: user.email, password: 'Not-the-one-1' })
    const unknown = await post('login', { email: 'nobody@geoflora.test', password: PASSWORD })

    expect(wrong.status).toBe(401)
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS')
    expect(unknown.status).toBe(401)
    expect(unknown.body).toEqual(wrong.body)
    expect(unknown.headers['set-cookie']).toBeUndefined()
  })

  test('refuses a mobile user', async () => {
    const { res } = await signIn(app, await createUser({ role: 'mobile_user' }))

    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('FORBIDDEN')
  })

  test('says an account is disabled only to someone with its password', async () => {
    const user = await createUser({ status: 'disabled' })

    expect((await signIn(app, user)).res.body.error.code).toBe('ACCOUNT_DISABLED')
    expect((await signIn(app, user, 'Not-the-one-1')).res.body.error.code).toBe('INVALID_CREDENTIALS')
  })

  test.each([
    ['nothing', {}],
    ['an object for the email', { email: { $ne: null }, password: PASSWORD }],
    ['a field it does not know', { email: 'a@geoflora.test', password: PASSWORD, role: 'super_admin' }],
  ])('rejects a body with %s', async (_name, body) => {
    const res = await post('login', body)

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })

  test('has no public sign-up', async () => {
    expect((await post('register', {})).status).toBe(404)
  })
})

describe('the access token', () => {
  test('shows the profile', async () => {
    const user = await createUser()
    const { token } = await signIn(app, user)
    const res = await me(token)

    expect(res.status).toBe(200)
    expect(res.body.user.email).toBe(user.email)
    expect(res.body.sessionExpiresAt).toEqual(expect.any(String))
    expect(res.body.accessExpiresAt).toEqual(expect.any(String))
  })

  test('is required', async () => {
    const res = await request(app).get('/api/portal/auth/me')

    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('UNAUTHENTICATED')
  })

  test.each([
    ['is not a token', () => 'nonsense'],
    ['is signed with another secret', claims => jwt.sign(claims, 'someone-elses-secret')],
    ['has expired', claims => jwt.sign({ ...claims, exp: 1 }, settings.jwtAccessSecret)],
    ['is not signed', claims => jwt.sign(claims, null, { algorithm: 'none' })],
  ])('is refused when it %s', async (_name, forge) => {
    const { token } = await signIn(app, await createUser())
    const { exp, ...claims } = jwt.decode(token)

    expect((await me(forge(claims))).status).toBe(401)
  })

  test('stops working when the account is disabled', async () => {
    const user = await createUser()
    const { token, cookie } = await signIn(app, user)
    await User.updateOne({ _id: user._id }, { status: 'disabled' })

    expect((await me(token)).status).toBe(401)
    expect((await refresh(cookie)).status).toBe(401)
  })

  test('stops working when the token version moves on', async () => {
    const user = await createUser()
    const { token, cookie } = await signIn(app, user)
    await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } })

    expect((await me(token)).status).toBe(401)
    expect((await refresh(cookie)).status).toBe(401)
  })
})

describe('refreshing', () => {
  test('gives a new cookie and token without extending the session', async () => {
    const signedIn = await signIn(app, await createUser())
    const res = await refresh(signedIn.cookie)

    expect(res.status).toBe(200)
    expect(cookieFrom(res)).not.toBe(signedIn.cookie)
    expect(res.body.sessionExpiresAt).toBe(signedIn.res.body.sessionExpiresAt)
    expect((await me(res.body.accessToken)).status).toBe(200)
    expect((await refresh(cookieFrom(res))).status).toBe(200)
  })

  test('refuses the old cookie, but forgives two requests at once', async () => {
    const signedIn = await signIn(app, await createUser())
    const next = cookieFrom(await refresh(signedIn.cookie))

    expect((await refresh(signedIn.cookie)).status).toBe(401)
    expect((await refresh(next)).status).toBe(200)
  })

  test('ends the session when an old cookie comes back later', async () => {
    const user = await createUser()
    const signedIn = await signIn(app, user)
    const next = cookieFrom(await refresh(signedIn.cookie))
    await Session.updateOne({ userId: user._id }, { rotatedAt: new Date(Date.now() - 60_000) })

    expect((await refresh(signedIn.cookie)).status).toBe(401)
    expect((await refresh(next)).status).toBe(401)
  })

  test('does not end a session for a made-up token', async () => {
    const user = await createUser()
    const { cookie } = await signIn(app, user)
    const session = await Session.findOne({ userId: user._id })

    expect((await refresh(`gf_refresh=${session._id}.${'x'.repeat(43)}`)).status).toBe(401)
    expect((await refresh(cookie)).status).toBe(200)
  })

  test('refuses an expired session, and a request with no cookie', async () => {
    const user = await createUser()
    const { cookie } = await signIn(app, user)
    await Session.updateOne({ userId: user._id }, { expiresAt: new Date(Date.now() - 1000) })

    expect((await refresh(cookie)).status).toBe(401)
    expect((await request(app).post('/api/portal/auth/refresh')).status).toBe(401)
  })
})

describe('signing out', () => {
  test('ends the session and clears the cookie', async () => {
    const { token, cookie } = await signIn(app, await createUser())
    const res = await request(app).post('/api/portal/auth/logout').set('Cookie', cookie).set(bearer(token))

    expect(res.status).toBe(204)
    expect(res.headers['set-cookie'][0]).toMatch(/^gf_refresh=;/)
    expect((await me(token)).status).toBe(401)
    expect((await refresh(cookie)).status).toBe(401)
  })

  test('works from the cookie alone, when the access token has expired', async () => {
    const { cookie } = await signIn(app, await createUser())

    expect((await request(app).post('/api/portal/auth/logout').set('Cookie', cookie)).status).toBe(204)
    expect((await refresh(cookie)).status).toBe(401)
  })
})

describe('replacing a temporary password', () => {
  const temporary = () => createUser({ status: 'invited', mustChangePassword: true })

  async function setupToken(user) {
    const { res } = await signIn(app, user)
    return res.body.error.details.setupToken
  }

  test('is required before anything else', async () => {
    const { res } = await signIn(app, await temporary())

    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED')
    expect(res.headers['set-cookie']).toBeUndefined()
    expect((await me(res.body.error.details.setupToken)).status).toBe(401)
  })

  test('activates the account and signs in', async () => {
    const user = await temporary()
    const token = await setupToken(user)
    const res = await post('setup-password', { setupToken: token, newPassword: 'My-own-pass-2' })

    expect(res.status).toBe(200)
    expect((await me(res.body.accessToken)).status).toBe(200)
    expect(res.body.user.status).toBe('active')
    expect((await signIn(app, user, 'My-own-pass-2')).res.status).toBe(200)
    expect((await signIn(app, user)).res.status).toBe(401)
  })

  test('works once', async () => {
    const token = await setupToken(await temporary())
    await post('setup-password', { setupToken: token, newPassword: 'My-own-pass-2' })
    const again = await post('setup-password', { setupToken: token, newPassword: 'Another-pass-3' })

    expect(again.status).toBe(401)
  })

  test.each([
    ['is short', 'Ab1'],
    ['has no number', 'Only-letters-here'],
    ['has no letter', '1234567890'],
    ['is longer than bcrypt reads', `a1${'x'.repeat(71)}`],
    ['is the temporary password again', PASSWORD],
  ])('rejects a new password that %s', async (_name, newPassword) => {
    const token = await setupToken(await temporary())
    const res = await post('setup-password', { setupToken: token, newPassword })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(JSON.stringify(res.body)).not.toContain(newPassword)
  })

  test('refuses a token that is not a setup token', async () => {
    const { token } = await signIn(app, await createUser())
    const res = await post('setup-password', { setupToken: token, newPassword: 'My-own-pass-2' })

    expect(res.status).toBe(401)
  })
})

describe('changing a password', () => {
  const change = (token, body) => post('change-password', body, bearer(token))

  test('needs the current password and a different new one', async () => {
    const { token } = await signIn(app, await createUser())
    const wrong = await change(token, { currentPassword: 'Not-the-one-1', newPassword: 'My-own-pass-2' })
    const same = await change(token, { currentPassword: PASSWORD, newPassword: PASSWORD })

    expect(wrong.status).toBe(400)
    expect(wrong.body.error.code).toBe('INCORRECT_PASSWORD')
    expect(same.status).toBe(400)
  })

  test('signs every other device out and keeps this one in', async () => {
    const user = await createUser()
    const phone = await signIn(app, user)
    const laptop = await signIn(app, user)
    const res = await change(laptop.token, { currentPassword: PASSWORD, newPassword: 'My-own-pass-2' })

    expect(res.status).toBe(200)
    expect((await me(phone.token)).status).toBe(401)
    expect((await refresh(phone.cookie)).status).toBe(401)
    expect((await refresh(laptop.cookie)).status).toBe(401)
    expect((await me(res.body.accessToken)).status).toBe(200)
    expect((await refresh(cookieFrom(res))).status).toBe(200)
    expect((await signIn(app, user, 'My-own-pass-2')).res.status).toBe(200)
  })
})

describe('signed-in devices', () => {
  const list = token => request(app).get('/api/portal/auth/sessions').set(bearer(token))
  const agent = value => user =>
    request(app).post('/api/portal/auth/login').set('User-Agent', value).send({ email: user.email, password: PASSWORD })

  test('lists them and marks the current one', async () => {
    const user = await createUser()
    await agent('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0 Safari/537.36')(user)
    const phone = await agent('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Version/19.0 Mobile Safari/604.1')(user)
    const res = await list(phone.body.accessToken)

    expect(res.status).toBe(200)
    expect(res.body.data.map(session => [session.label, session.current])).toEqual(
      expect.arrayContaining([['Chrome on Windows', false], ['Safari on iPhone', true]]))
    expect(res.body.data).toHaveLength(2)
    expect(Object.keys(res.body.data[0]).sort()).toEqual(['current', 'id', 'label', 'lastActiveAt'])
  })

  test('can all be signed out except this one', async () => {
    const user = await createUser()
    const other = await signIn(app, user)
    const mine = await signIn(app, user)
    const res = await post('sessions/revoke-others', {}, bearer(mine.token))

    expect(res.status).toBe(204)
    expect((await me(other.token)).status).toBe(401)
    expect((await refresh(other.cookie)).status).toBe(401)
    expect((await me(mine.token)).status).toBe(200)
    expect((await list(mine.token)).body.data).toHaveLength(1)
  })
})
