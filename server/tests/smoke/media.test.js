import request from 'supertest'
import { User } from '../../models/index.js'
import { reconcilePublicVisibility, saveEvidence, saveImage } from '../../services/media.service.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb, freshDb, newId } from '../setup/db.js'
import { pdf, png } from '../setup/images.js'

const app = authApp()

beforeAll(freshDb)
afterAll(disconnectDb)

const get = (fileId, headers = {}) => request(app).get(`/api/media/${fileId}`).set(headers)
const picture = async () => (await saveImage(await png(), { ownerType: 'plant', ownerId: newId(), uploadedBy: newId() }))
  .imageFileId
const setCookies = res => res.headers['set-cookie'] ?? []
const mediaCookie = res => setCookies(res).find(cookie => cookie.startsWith('gf_media='))

async function staff(fields) {
  const user = await createUser(fields)
  const { res, token } = await signIn(app, user)
  return { user, token, cookie: mediaCookie(res)?.split(';')[0], signedIn: res }
}

describe('a published image', () => {
  test('is served to anyone, cached for good, with nothing about who uploaded it', async () => {
    const fileId = await picture()
    await reconcilePublicVisibility([fileId])

    const res = await get(fileId)

    expect(res.status).toBe(200)
    expect(res.headers).toMatchObject({
      'content-type': 'image/webp',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      // The public website may run on another origin than the API.
      'cross-origin-resource-policy': 'cross-origin',
      etag: `"${fileId}"`,
    })
    expect(res.headers['content-disposition']).toBeUndefined()
    expect(Number(res.headers['content-length'])).toBe(res.body.length)
  })

  test('answers 304 when the browser already has it', async () => {
    const fileId = await picture()
    await reconcilePublicVisibility([fileId])

    const res = await get(fileId, { 'If-None-Match': `"${fileId}"` })

    expect(res.status).toBe(304)
  })
})

describe('an unpublished image', () => {
  test('looks missing to the public, even with its ETag', async () => {
    const fileId = await picture()

    expect((await get(fileId)).status).toBe(404)
    expect((await get(fileId, { 'If-None-Match': `"${fileId}"` })).status).toBe(404)
  })

  test.each(['super_admin', 'admin'])('is shown to a signed-in %s by token or cookie, and not cached', async role => {
    const fileId = await picture()
    const { token, cookie } = await staff({ role })

    for (const headers of [bearer(token), { Cookie: cookie }]) {
      const res = await get(fileId, headers)
      expect(res.status).toBe(200)
      expect(res.headers['cache-control']).toBe('private, no-store')
      expect(res.headers['cross-origin-resource-policy']).toBe('same-origin')
    }
  })

  test('is hidden again after sign-out', async () => {
    const fileId = await picture()
    const { cookie, token } = await staff()

    const out = await request(app).post('/api/portal/auth/logout').set(bearer(token))

    expect((await get(fileId, { Cookie: cookie })).status).toBe(404)
    expect(mediaCookie(out)).toMatch(/^gf_media=;/)
  })

  test('is hidden from a disabled account at once', async () => {
    const fileId = await picture()
    const { user, cookie } = await staff()
    await User.updateOne({ _id: user._id }, { status: 'disabled' })

    expect((await get(fileId, { Cookie: cookie })).status).toBe(404)
  })
})

describe('the media cookie', () => {
  test('is HttpOnly, sent only to /api/media, and set again on refresh', async () => {
    const { signedIn } = await staff()
    const cookie = mediaCookie(signedIn)

    expect(cookie).toContain('Path=/api/media')
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    const refreshed = await request(app).post('/api/portal/auth/refresh')
      .set('Cookie', setCookies(signedIn)[0].split(';')[0])
    expect(mediaCookie(refreshed)).toBeDefined()
  })

  test('cannot be used to sign in to the portal', async () => {
    const { cookie } = await staff()
    const token = cookie.slice('gf_media='.length)

    expect((await request(app).get('/api/portal/auth/me').set(bearer(token))).status).toBe(401)
  })
})

describe('credential evidence', () => {
  test('is for Admins and the person who sent it, and downloads as a file', async () => {
    const requester = await staff()
    const admin = await staff({ role: 'super_admin' })
    const otherVerifier = await staff()
    const fileId = await saveEvidence(pdf, { ownerId: newId(), uploadedBy: requester.user._id })

    for (const who of [requester, admin]) {
      const res = await get(fileId, bearer(who.token))
      expect(res.status).toBe(200)
      expect(res.headers['content-type']).toBe('application/pdf')
      expect(res.headers['content-disposition']).toMatch(/^attachment; filename="[0-9a-f-]{36}\.pdf"$/)
    }
    expect((await get(fileId, bearer(otherVerifier.token))).status).toBe(404)
    expect((await get(fileId)).status).toBe(404)
  })
})

test.each([String(newId()), 'not-an-id', '../secret'])('answers 404 for %s', async fileId => {
  const res = await get(encodeURIComponent(fileId))

  expect(res.status).toBe(404)
  expect(res.body.error.code).toBe('NOT_FOUND')
})
