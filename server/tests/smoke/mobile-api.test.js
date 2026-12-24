// The phone app's routes: accounts, the published catalog, saved plants and sightings.
import request from 'supertest'
import { NameIssue, Review, Session, Sighting, User } from '../../models/index.js'
import { findFile } from '../../services/media.service.js'
import { authApp, bearer, createUser, PASSWORD, signIn } from '../setup/auth.js'
import { disconnectDb, newId } from '../setup/db.js'
import { geotaggedJpeg, png, svg } from '../setup/images.js'
import { freshWorkflowDb, makePlant, YES } from '../setup/workflow.js'

const app = authApp()
const mobile = (method, path, token) => {
  const req = request(app)[method](`/api/mobile${path}`)
  return token ? req.set(bearer(token)) : req
}

let lagundi
let draft
const people = {}

const register = (email, extra = {}) =>
  mobile('post', '/auth/register').send({ email, password: 'Leafy-pass-1', displayName: 'App Person', ...extra })

const send = async (token, fields = {}, photo) => {
  const req = mobile('post', '/sightings', token)
  const all = { reportedPlantName: 'Lagundi', dateSeen: '2026-12-01', lat: '14.5', lng: '120.5', ...fields }
  for (const [name, value] of Object.entries(all)) if (value !== undefined) req.field(name, value)
  return photo === null ? req : req.attach('photo', photo ?? await png(), 'leaf.png')
}

beforeAll(async () => {
  await freshWorkflowDb()
  people.admin = await createUser({ role: 'super_admin' })
  people.verifier = await createUser({ role: 'admin' })
  people.adminToken = (await signIn(app, people.admin)).token
  people.verifierToken = (await signIn(app, people.verifier)).token
  lagundi = await makePlant({
    slug: 'lagundi', tagalogName: 'Lagundi', englishName: 'Chaste tree', localNames: ['Dangla'], status: 'approved',
  })
  draft = await makePlant({ slug: 'lihim', tagalogName: 'Lihim' })
  people.ana = (await register('ana@geoflora.test')).body
  people.ben = (await register('ben@geoflora.test')).body
})
afterAll(disconnectDb)

describe('app accounts', () => {
  test('registering makes an app account whatever role is asked for', async () => {
    const res = await register('Sneaky@GeoFlora.test', { role: 'super_admin', isOwner: true, status: 'disabled' })

    expect(res.status).toBe(201)
    expect(res.body.user).toMatchObject({ email: 'sneaky@geoflora.test', role: 'mobile_user', status: 'active' })
    expect(res.body.accessToken).toBeDefined()
    expect(res.body.refreshToken).toBeDefined()
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.headers['set-cookie']).toBeUndefined()
    expect(JSON.stringify(res.body)).not.toContain('Leafy-pass-1')
    expect((await User.findOne({ email: 'sneaky@geoflora.test' })).isOwner).toBe(false)
  })

  test('refuses a weak password and an email already used', async () => {
    const weak = await mobile('post', '/auth/register')
      .send({ email: 'weak@geoflora.test', password: 'short', displayName: 'Weak' })
    expect(weak.body.error.details[0].field).toBe('password')

    const again = await register('ana@geoflora.test')
    expect(again.status).toBe(409)
    expect(again.body.error.code).toBe('EMAIL_IN_USE')
  })

  test('signs in with the right password only', async () => {
    const login = password => mobile('post', '/auth/login').send({ email: 'ana@geoflora.test', password })

    expect((await login('Leafy-pass-1')).status).toBe(200)
    expect((await login('wrong-pass-1')).body.error.code).toBe('INVALID_CREDENTIALS')
  })

  test('keeps staff and app sign-ins apart', async () => {
    const staff = await mobile('post', '/auth/login').send({ email: people.admin.email, password: PASSWORD })
    expect(staff.status).toBe(403)

    const onPortal = path => request(app).get(`/api/portal${path}`).set(bearer(people.ana.accessToken))
    expect((await onPortal('/auth/me')).status).toBe(403)
    expect((await onPortal('/admin/plants')).status).toBe(403)
    expect((await mobile('get', '/auth/me', people.adminToken)).status).toBe(401)

    const swapped = await request(app).post('/api/portal/auth/refresh')
      .set('Cookie', `gf_refresh=${(await register('swap@geoflora.test')).body.refreshToken}`)
    expect(swapped.status).toBe(401)
    const { cookie } = await signIn(app, people.verifier)
    expect((await mobile('post', '/auth/refresh').send({ refreshToken: cookie.split('=')[1] })).status).toBe(401)
  })

  test('refreshing gives new tokens and retires the old ones', async () => {
    const first = (await register('rotate@geoflora.test')).body

    const next = await mobile('post', '/auth/refresh').send({ refreshToken: first.refreshToken })

    expect(next.status).toBe(200)
    expect(next.body.refreshToken).not.toBe(first.refreshToken)
    expect((await mobile('get', '/auth/me', next.body.accessToken)).status).toBe(200)
    // The sign-in lasts 30 days.
    const days = (new Date(next.body.sessionExpiresAt) - Date.now()) / 86_400_000
    expect(days).toBeGreaterThan(29)
  })

  test('signing out ends the session', async () => {
    const who = (await register('leaving@geoflora.test')).body

    expect((await mobile('post', '/auth/logout', who.accessToken)).status).toBe(204)
    expect((await mobile('get', '/auth/me', who.accessToken)).status).toBe(401)
    expect((await mobile('post', '/auth/refresh').send({ refreshToken: who.refreshToken })).status).toBe(401)
  })

  test('a disabled account is turned away at once', async () => {
    const who = (await register('gone@geoflora.test')).body
    await User.updateOne({ _id: who.user.id }, { status: 'disabled' })

    expect((await mobile('get', '/auth/me', who.accessToken)).status).toBe(401)
    const login = await mobile('post', '/auth/login').send({ email: 'gone@geoflora.test', password: 'Leafy-pass-1' })
    expect(login.body.error.code).toBe('ACCOUNT_DISABLED')
  })

  test('only the display name can be changed', async () => {
    const res = await mobile('patch', '/auth/me', people.ana.accessToken)
      .send({ displayName: 'Ana', role: 'admin', status: 'disabled' })

    expect(res.body.user).toMatchObject({ displayName: 'Ana', role: 'mobile_user', status: 'active' })
  })
})

describe('sending a sighting', () => {
  test('needs an app account', async () => {
    expect((await send()).status).toBe(401)
    expect((await send(people.adminToken)).status).toBe(401)
  })

  test('keeps the exact point, the province and who sent it, and answers with neither id', async () => {
    const res = await send(people.ana.accessToken, {
      matchedPlantId: String(lagundi._id), namedPlace: 'Beside the chapel', submitterNote: 'Near the river.',
    })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      reportedPlantName: 'Lagundi', status: 'pending_review', province: { code: 'PH-AAA' },
      location: { type: 'Point', coordinates: [120.5, 14.5] },
    })
    expect(JSON.stringify(res.body)).not.toMatch(/userId|submitterCode|User \d/)
    const saved = await Sighting.findById(res.body.id)
    expect(String(saved.userId)).toBe(people.ana.user.id)
    expect(saved.submitterCode).toMatch(/^User \d{4}$/)
    expect(saved.status).toBe('submitted')
  })

  test('gives each sender one pseudonym of their own', async () => {
    const [first, second, other] = [
      await send(people.ana.accessToken), await send(people.ana.accessToken), await send(people.ben.accessToken),
    ]
    const code = async res => (await Sighting.findById(res.body.id)).submitterCode

    expect(await code(first)).toBe(await code(second))
    expect(await code(other)).not.toBe(await code(first))
  })

  test('reads the place from the photo when none is typed, then drops the photo details', async () => {
    const res = await send(people.ana.accessToken, { lat: undefined, lng: undefined }, await geotaggedJpeg())

    expect(res.status).toBe(201)
    expect(res.body.location.coordinates).toEqual([120.5, 14.5])
    const saved = await Sighting.findById(res.body.id)
    const file = await findFile(saved.imageFileId)
    expect(file.metadata).toMatchObject({ visibility: 'restricted', contentType: 'image/webp', ownerType: 'sighting' })
    const photo = await request(app).get(res.body.imageUrl).set(bearer(people.ana.accessToken)).buffer(true)
    expect(photo.status).toBe(200)
    expect(photo.body.includes(Buffer.from('TestCam'))).toBe(false)
  })

  test.each([
    ['no place at all', { lat: undefined, lng: undefined }, 'location'],
    ['half a place', { lng: undefined }, 'location'],
    ['a point outside Luzon', { lat: '1', lng: '1' }, 'location'],
    ['a date still to come', { dateSeen: '2030-01-01' }, 'dateSeen'],
    ['a plant that does not exist', { matchedPlantId: String(newId()) }, 'matchedPlantId'],
    ['no plant name', { reportedPlantName: ' ' }, 'reportedPlantName'],
  ])('refuses %s and keeps nothing', async (_what, fields, field) => {
    const before = await Sighting.countDocuments()

    const res = await send(people.ana.accessToken, fields)

    expect(res.status).toBe(400)
    expect(res.body.error.details[0].field).toBe(field)
    expect(await Sighting.countDocuments()).toBe(before)
  })

  test('needs a photo that is a picture', async () => {
    expect((await send(people.ana.accessToken, {}, null)).body.error.details[0].field).toBe('photo')
    expect((await send(people.ana.accessToken, {}, svg)).body.error.code).toBe('INVALID_IMAGE')
  })

  test('sent twice with the same reference is kept once', async () => {
    const before = await Sighting.countDocuments()

    const first = await send(people.ana.accessToken, { clientRef: 'phone-0001' })
    const again = await send(people.ana.accessToken, { clientRef: 'phone-0001' })

    expect([first.status, again.status]).toEqual([201, 200])
    expect(again.body.id).toBe(first.body.id)
    expect(await Sighting.countDocuments()).toBe(before + 1)
    // Another person may use the same reference.
    expect((await send(people.ben.accessToken, { clientRef: 'phone-0001' })).status).toBe(201)
  })

  test('raises a name question once, for a name no plant has', async () => {
    await send(people.ana.accessToken, { reportedPlantName: 'Dangla' })
    await send(people.ana.accessToken, { reportedPlantName: 'chaste TREE' })
    await send(people.ana.accessToken, { reportedPlantName: 'Sampasampalukan' })
    await send(people.ben.accessToken, { reportedPlantName: 'sampasampalukan' })

    const issues = await NameIssue.find().lean()
    expect(issues.map(issue => [issue.label, issue.status])).toEqual([['Sampasampalukan', 'open']])
  })

  test('shows each person only their own, with the outcome', async () => {
    const who = (await register('mine@geoflora.test')).body
    const [waiting, triaged, rejected] = [
      (await send(who.accessToken)).body, (await send(who.accessToken)).body, (await send(who.accessToken)).body,
    ]
    await Sighting.updateOne({ _id: triaged.id },
      { status: 'rejected', rejectedByRole: 'super_admin', triageNote: 'Private triage note.' })
    await Sighting.updateOne({ _id: rejected.id },
      { status: 'rejected', rejectedByRole: 'admin', rejectionReason: 'The leaf is not clear.' })

    const res = await mobile('get', '/sightings/mine', who.accessToken)

    expect(res.body.meta.total).toBe(3)
    expect(res.body.data.map(row => [row.id, row.status, row.rejectionReason])).toEqual([
      [rejected.id, 'not_accepted', 'The leaf is not clear.'],
      [triaged.id, 'not_accepted', undefined],
      [waiting.id, 'pending_review', undefined],
    ])
    expect(JSON.stringify(res.body)).not.toContain('Private triage note')
    // Another app user cannot open the photo.
    expect((await request(app).get(waiting.thumbUrl).set(bearer(people.ben.accessToken))).status).toBe(404)
  })
})

describe('the catalog on the phone', () => {
  const releases = () => request(app).post('/api/portal/admin/releases/publish').set(bearer(people.adminToken))
  const publish = async () => {
    const pending = await request(app).get('/api/portal/admin/releases/pending').set(bearer(people.adminToken))
    return releases().send({
      version: pending.body.suggestedVersion, changelog: 'Plants.',
      items: pending.body.changes.map(({ type, id }) => ({ type, id })),
    })
  }
  let sighting

  test('is empty before anything is published', async () => {
    const version = await mobile('get', '/catalog/version')
    const sync = await mobile('get', '/catalog/sync')

    expect(version.body).toEqual({ version: null, publishedAt: null, itemCounts: null })
    expect(sync.body).toMatchObject({ version: null, upToDate: false, plants: [], mapPins: [], sources: [] })
    expect((await mobile('put', `/saved-plants/${lagundi._id}`, people.ana.accessToken)).status).toBe(404)
  })

  test('carries a published sighting as an exact pin that names nobody', async () => {
    sighting = (await send(people.ana.accessToken, { matchedPlantId: String(lagundi._id), lat: '14.25' })).body
    await request(app).post(`/api/portal/admin/sightings/${sighting.id}/triage`).set(bearer(people.adminToken))
      .send({ decision: 'approve', checks: YES })
    await request(app).post(`/api/portal/verifier/sightings/${sighting.id}/decision`)
      .set(bearer(people.verifierToken)).send({ decision: 'approve', checks: [true, true, true] })
    // Past the ten seconds in which the Verifier can take it back.
    await Review.updateMany({}, { undoUntil: new Date(0) })
    expect((await publish()).status).toBe(201)

    const res = await mobile('get', '/catalog/sync')

    expect(res.body).toMatchObject({ version: '1.0.0', upToDate: false })
    expect(res.body.plants.map(plant => [plant.id, plant.slug])).toEqual([[String(lagundi._id), 'lagundi']])
    expect(res.body.mapPins).toEqual([expect.objectContaining({
      plantSlug: 'lagundi', provinceCode: 'PH-AAA', sourceType: 'Sighting',
      location: { type: 'Point', coordinates: [120.5, 14.25] },
    })])
    expect(res.body.provinces).toContainEqual({ code: 'PH-AAA', name: 'West Square', islandGroup: 'Luzon', records: 1 })
    expect(res.body.sources.length).toBeGreaterThan(0)
    expect(res.body.warnings).toEqual([])
    const everything = JSON.stringify(res.body)
    expect(everything).not.toContain(people.ana.user.id)
    expect(everything).not.toMatch(/userId|submitterCode|submitterNote|ana@geoflora|User \d{4}|Lihim/)
    expect((await request(app).get(res.body.mapPins[0].thumbUrl)).status).toBe(200)
    const mine = (await mobile('get', '/sightings/mine', people.ana.accessToken)).body.data[0]
    expect(mine).toMatchObject({ id: sighting.id, status: 'approved' })
  })

  test('says the version and what is in it', async () => {
    const res = await mobile('get', '/catalog/version')

    expect(res.body).toMatchObject({ version: '1.0.0', itemCounts: { plants: 1, records: 1 } })
    expect(res.body.publishedAt).toBeDefined()
  })

  test('is not sent again to a phone that has it', async () => {
    const same = await mobile('get', '/catalog/sync?sinceVersion=1.0.0')
    expect(same.body).toEqual({ version: '1.0.0', upToDate: true })

    const old = await mobile('get', '/catalog/sync?sinceVersion=0.9.0')
    expect(old.body.plants).toHaveLength(1)

    const tagged = await mobile('get', '/catalog/sync')
    expect(tagged.headers.etag).toBe('"release-1.0.0"')
    const cached = await mobile('get', '/catalog/sync').set('If-None-Match', tagged.headers.etag)
    expect(cached.status).toBe(304)
  })

  test('saved plants follow the account, and only published ones can be saved', async () => {
    const token = people.ben.accessToken
    const path = `/saved-plants/${lagundi._id}`

    expect((await mobile('put', path, token)).body).toMatchObject({ plantId: String(lagundi._id), slug: 'lagundi' })
    expect((await mobile('put', path, token)).status).toBe(200)
    expect((await mobile('get', '/saved-plants', token)).body.data).toHaveLength(1)
    expect((await mobile('get', '/saved-plants', people.ana.accessToken)).body.data).toEqual([])
    expect((await mobile('put', `/saved-plants/${draft._id}`, token)).status).toBe(404)
    expect((await mobile('put', '/saved-plants/nope', token)).status).toBe(404)
    expect((await mobile('delete', path, token)).status).toBe(204)
    expect((await mobile('delete', path, token)).status).toBe(204)
    expect((await mobile('get', '/saved-plants', token)).body.data).toEqual([])
    expect((await mobile('get', '/saved-plants')).status).toBe(401)
  })
})

describe('limits', () => {
  test('stops one person after too many sightings', async () => {
    const limited = authApp({ sightingLimits: { windowMs: 60_000, perUser: 2, perIp: 100 } })
    const who = (await register('busy@geoflora.test')).body
    const post = async fields => {
      const req = request(limited).post('/api/mobile/sightings').set(bearer(who.accessToken))
      for (const [name, value] of Object.entries(fields)) req.field(name, value)
      return req.attach('photo', await png(), 'leaf.png')
    }
    const good = { reportedPlantName: 'Lagundi', dateSeen: '2026-12-01', lat: '14.5', lng: '120.5' }

    // A rejected try does not use up the allowance.
    expect((await post({ ...good, lat: '1', lng: '1' })).status).toBe(400)
    expect((await post(good)).status).toBe(201)
    expect((await post(good)).status).toBe(201)
    expect((await post(good)).status).toBe(429)
  })

  test('stops an address that keeps registering', async () => {
    const limited = authApp({ appLimits: { windowMs: 60_000, registrationsPerIp: 2 } })
    const post = n => request(limited).post('/api/mobile/auth/register')
      .send({ email: `bulk${n}@geoflora.test`, password: 'Leafy-pass-1', displayName: 'Bulk' })

    expect([(await post(1)).status, (await post(2)).status, (await post(3)).status]).toEqual([201, 201, 429])
    expect(await Session.countDocuments()).toBeGreaterThan(0)
  })
})
