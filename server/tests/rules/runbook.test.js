// The runbook in PLAN-BE-10 §5, through the API: the staff portal, the public website, the app and a
// rollback. The steps build on each other, and only the accounts and provinces are put in by hand.
import request from 'supertest'
import { ReleaseItem, Review, User } from '../../models/index.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb } from '../setup/db.js'
import { geotaggedJpeg, png } from '../setup/images.js'
import { routesOf } from '../setup/routes.js'
import { freshWorkflowDb, YES } from '../setup/workflow.js'

const app = authApp({ publicPerMinute: 10_000 })
const EXACT = [120.25, 14.25]
const NOTE = 'Seen behind the old chapel'
const people = {}
const made = {}

const as = who => (method, path) => {
  const req = request(app)[method](`/api${path}`)
  return who ? req.set(bearer(who.token)) : req
}
const admin = (method, path) => as(people.admin)(method, `/portal/admin${path}`)
const verifier = (method, path) => as(people.verifier)(method, `/portal/verifier${path}`)
const anyone = path => as()('get', path)

// Publishing and promotion wait for the Verifier's undo window, which this skips over.
const closeUndoWindow = () => Review.updateMany({}, { undoUntil: new Date(0) })

async function publish(version, changelog) {
  const pending = await admin('get', '/releases/pending')
  expect(pending.status).toBe(200)
  return admin('post', '/releases/publish').send({
    version, changelog, items: pending.body.changes.map(({ type, id }) => ({ type, id })),
  })
}

// Everything a stranger can read, from whatever open routes there are.
async function everythingPublic() {
  const paths = routesOf(app)
    .filter(route => route.method === 'get' && /^\/api\/(public|mobile\/catalog)\//.test(route.path))
    .map(route => route.path.replace('/api', '').replace(':slug', made.plant.slug))
  const bodies = []
  for (const path of paths) {
    const res = await anyone(path)
    expect([path, res.status]).toEqual([path, 200])
    bodies.push(res.body)
  }
  return { paths, text: JSON.stringify(bodies) }
}

beforeAll(async () => {
  await freshWorkflowDb()
  for (const [key, role, displayName] of [
    ['admin', 'super_admin', 'Andres Cataloguer'], ['verifier', 'admin', 'Vilma Checker'],
  ]) {
    const user = await createUser({ role, displayName })
    people[key] = { user, token: (await signIn(app, user)).token }
  }
})
afterAll(disconnectDb)

test('staff write an entry and its record, and the Verifier approves them', async () => {
  const sources = []
  for (const [title, type] of [['Field guide', 'Book'], ['Safety bulletin', 'Bulletin']]) {
    const res = await admin('post', '/sources').send({ title, type })
    expect(res.status).toBe(201)
    sources.push(res.body.id)
  }
  const [guide, safety] = sources

  const plant = await admin('post', '/plants').send({
    englishName: 'Chaste tree', tagalogName: 'Lagundi', scientificName: 'Vitex negundo', partsUsed: ['Leaf', 'Seed'],
    summary: 'A shrub.', description: 'A branching shrub.', habitat: 'Open ground.',
    isToxic: true, toxicParts: ['Seed'], toxicWarningText: 'Do not eat the seed.',
    sourceLinks: [
      { section: 'basic', sourceId: guide }, { section: 'overview', sourceId: guide },
      { section: 'safety', sourceId: safety },
    ],
  })
  expect(plant.status).toBe(201)
  made.plant = plant.body
  expect((await admin('post', `/plants/${made.plant.id}/image`).attach('image', await png(), 'lagundi.png')).status)
    .toBeLessThan(300)
  await admin('post', '/plants').send({ tagalogName: 'Lihim' }).expect(201)

  const record = await admin('post', '/records').send({
    plantId: made.plant.id, location: { type: 'Point', coordinates: [120.5, 14.5] },
    sourceLabel: 'Herbarium sheet', observationYear: 2024, confidence: 'high',
  })
  expect(record.status).toBe(201)

  for (const [area, checked, id] of [['plants', 'entries', made.plant.id], ['records', 'records', record.body.id]]) {
    await admin('post', `/${area}/${id}/transitions`).send({ action: 'submit' }).expect(200)
    await admin('post', `/${area}/${id}/transitions`).send({ action: 'send_to_verifier', checks: YES }).expect(200)
    await verifier('post', `/${checked}/${id}/comments`).send({ body: 'Checked the leaf.' }).expect(201)
    const decided = await verifier('post', `/${checked}/${id}/decision`).send({ decision: 'approve', checks: YES })
    expect(decided.body.status).toBe('approved')
  }
})

test('nothing shows until the Admin publishes, and then only what was approved', async () => {
  expect((await anyone('/public/plants')).body.meta.total).toBe(0)
  expect((await anyone('/mobile/catalog/sync')).body.plants).toEqual([])
  await closeUndoWindow()

  expect((await publish('1.0.0', 'First plant.')).status).toBe(201)

  const list = await anyone('/public/plants')
  expect(list.body.data.map(plant => plant.tagalogName)).toEqual(['Lagundi'])
  const page = await anyone(`/public/plants/${made.plant.slug}`)
  expect(page.body).toMatchObject({ isToxic: true, toxicWarningText: 'Do not eat the seed.' })
  const picture = await request(app).get(page.body.imageUrl)
  expect([picture.status, picture.type]).toEqual([200, 'image/webp'])
  const pins = await anyone('/public/map/pins')
  expect(pins.body.data.map(pin => pin.location.coordinates)).toEqual([[120.5, 14.5]])
  expect((await anyone('/public/map/provinces')).body.provinces.map(province => province.id)).toEqual(['PH-AAA'])
})

test('an app user takes the catalog and sends a sighting with an exact point and a photo', async () => {
  const registered = await as()('post', '/mobile/auth/register')
    .send({ email: 'maria.sender@geoflora.test', password: 'Leafy-pass-1', displayName: 'Maria Sender' })
  expect(registered.status).toBe(201)
  people.sender = { token: registered.body.accessToken }
  expect((await anyone('/mobile/catalog/sync')).body.version).toBe('1.0.0')

  const sent = await as(people.sender)('post', '/mobile/sightings')
    .field('reportedPlantName', 'Lagundi').field('matchedPlantId', made.plant.id)
    .field('dateSeen', '2026-12-01').field('lat', String(EXACT[1])).field('lng', String(EXACT[0]))
    .field('submitterNote', NOTE)
    .attach('photo', await geotaggedJpeg(), 'leaf.jpg')

  expect(sent.status).toBe(201)
  made.sighting = sent.body
  // Waiting for review, so only staff and its sender may see it.
  expect((await request(app).get(made.sighting.imageUrl)).status).toBe(404)
})

test('both reviews pass the sighting, and the next version pins it without naming anyone', async () => {
  const waiting = await admin('get', '/sightings')
  expect(waiting.body.data.map(sighting => sighting.id)).toEqual([made.sighting.id])
  await admin('post', `/sightings/${made.sighting.id}/triage`).send({ decision: 'approve', checks: YES }).expect(200)
  await verifier('post', `/sightings/${made.sighting.id}/decision`)
    .send({ decision: 'approve', checks: [true, true, true] }).expect(200)
  await closeUndoWindow()

  expect((await publish('1.1.0', 'First sighting.')).status).toBe(201)

  const pins = await anyone('/public/map/pins')
  expect(pins.body.data.map(pin => pin.location.coordinates)).toContainEqual(EXACT)
  expect(pins.body.meta.total).toBe(2)
  expect((await anyone('/mobile/catalog/sync?sinceVersion=1.0.0')).body.mapPins).toHaveLength(2)
  const photo = await request(app).get(made.sighting.imageUrl)
  expect([photo.status, photo.type]).toEqual([200, 'image/webp'])

  const { paths, text } = await everythingPublic()
  expect(paths.length).toBeGreaterThanOrEqual(10)
  const stored = JSON.stringify(await ReleaseItem.find().lean())
  const users = await User.find().lean()
  expect(users).toHaveLength(3)
  const personal = [
    ...users.flatMap(user => [user.email, user.displayName, String(user._id), user.submitterCode]),
    NOTE, 'Lihim', 'Checked the leaf.',
  ].filter(Boolean)
  const headers = JSON.stringify(photo.headers)
  for (const [where, seen] of [['the open routes', text], ['the release', stored], ['the photo headers', headers]]) {
    expect([where, personal.filter(value => seen.includes(value))]).toEqual([where, []])
    expect([where, seen.match(/"(userId|submittedBy|createdBy|reviewedBy|uploadedBy|displayName|email)"/i)])
      .toEqual([where, null])
  }
})

test('a rollback restores the first version everywhere and keeps the history', async () => {
  const res = await admin('post', '/releases/1.0.0/rollback').send({ reason: 'The new pin needs another look.' })
  expect(res.status).toBe(200)

  expect((await anyone('/public/release')).body.release.version).toBe('1.0.0')
  expect((await anyone('/public/map/pins')).body.meta.total).toBe(1)
  const synced = await anyone('/mobile/catalog/sync?sinceVersion=1.1.0')
  expect(synced.body).toMatchObject({ version: '1.0.0', upToDate: false })
  expect(synced.body.mapPins).toHaveLength(1)
  expect((await request(app).get(made.sighting.imageUrl)).status).toBe(404)
  const history = await admin('get', '/releases')
  expect(history.body.data.map(release => release.version)).toEqual(['1.1.0', '1.0.0'])
})
