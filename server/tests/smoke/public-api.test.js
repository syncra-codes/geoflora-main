import request from 'supertest'
import { AppSetting, Plant, Record } from '../../models/index.js'
import { saveImage } from '../../services/media.service.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb, newId } from '../setup/db.js'
import { png } from '../setup/images.js'
import { freshWorkflowDb, makePlant, makeRecord, makeSource } from '../setup/workflow.js'

const app = authApp()
const get = (path, query = {}) => request(app).get(`/api/public${path}`).query(query)
const releases = (method, path, token) => request(app)[method](`/api/portal/admin/releases${path}`).set(bearer(token))

async function signedIn(fields) {
  const user = await createUser(fields)
  const { token } = await signIn(app, user)
  return { user, token }
}

let admin
let verifier
let lagundi
let record
let images

beforeAll(async () => {
  await freshWorkflowDb()
  admin = await signedIn({ role: 'super_admin', displayName: 'Admin Person' })
  verifier = await signedIn({ role: 'admin' })
  images = await saveImage(await png(), { ownerType: 'plant', ownerId: newId(), uploadedBy: admin.user._id })

  const source = await makeSource({ title: 'Field guide', author: 'R. Santos', year: 2020 })
  const safety = await makeSource({ title: 'Safety bulletin', type: 'Bulletin' })
  const links = [{ section: 'basic', sourceId: source._id }, { section: 'overview', sourceId: source._id }]
  lagundi = await makePlant({
    slug: 'lagundi', tagalogName: 'Lagundi', englishName: 'Chaste tree', localNames: ['Dangla'],
    sourceLinks: links, status: 'approved', ...images,
  })
  await makePlant({
    slug: 'sambong', tagalogName: 'Sambong', englishName: 'Ngai camphor', isToxic: true,
    toxicParts: ['Seed'], toxicWarningText: 'Do not eat the seed.', partsUsed: ['Leaf', 'Seed'],
    sourceLinks: [...links, { section: 'safety', sourceId: safety._id }], status: 'approved',
  })
  await makePlant({ slug: 'secret-draft', tagalogName: 'Lihim' })
  record = await makeRecord({
    plantId: lagundi._id, status: 'approved', datasetKey: 'herbarium-1', datasetTitle: 'Herbarium One',
    datasetUrl: 'https://example.org/one', license: 'CC0 1.0', observationYear: 2024,
  })
  await makeRecord({
    plantId: lagundi._id, status: 'approved', location: { type: 'Point', coordinates: [122.5, 14.5] },
    sourceLabel: 'Community sighting', sourceType: 'Sighting', verificationFlag: 'verified',
  })
  await AppSetting.create({ key: 'general', title: 'Do not self-medicate', body: 'Ask a doctor.', type: 'general' })
})
afterAll(disconnectDb)

describe('before anything is published', () => {
  test.each([
    ['/release', { release: null }],
    ['/plants', { data: [], meta: { page: 1, limit: 20, total: 0 } }],
    ['/map/pins', { data: [], meta: { total: 0 } }],
    ['/map/provinces', { accessed: null, sources: {}, provinces: [] }],
    ['/sources', { data: [], meta: { page: 1, limit: 20, total: 0 } }],
    ['/settings/warnings', { data: [] }],
  ])('%s is empty, never the drafts', async (path, body) => {
    const res = await get(path)

    expect(res.status).toBe(200)
    expect(res.body).toEqual(body)
  })

  test('a plant page does not exist', async () => {
    expect((await get('/plants/lagundi')).status).toBe(404)
  })

  test('the province list is always there', async () => {
    const res = await get('/provinces')

    expect(res.body.data).toContainEqual({ code: 'PH-AAA', name: 'West Square', islandGroup: 'Luzon' })
  })

  test('the picture of an approved plant is not public yet', async () => {
    expect((await request(app).get(`/api/media/${images.thumbFileId}`)).status).toBe(404)
  })
})

describe('the Admin release routes', () => {
  test.each([
    ['nobody', () => undefined, 401],
    ['a Verifier', () => verifier.token, 403],
  ])('are closed to %s', async (_who, token, status) => {
    const res = await request(app).get('/api/portal/admin/releases/pending').set(token() ? bearer(token()) : {})

    expect(res.status).toBe(status)
  })

  test.each([
    { version: '1.0.0', changelog: 'x' },
    { version: '1.0.0', changelog: 'x', items: [{ type: 'sighting', id: String(newId()) }] },
    { version: '1.0.0', changelog: 'x', items: [{ type: 'plant', id: 'nope' }] },
    { version: '1.0.0', changelog: 'x', items: [], extra: true },
  ])('check the publish request', async body => {
    const res = await releases('post', '/publish', admin.token).send(body)

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
  })

  test('publish what is waiting', async () => {
    const pending = await releases('get', '/pending', admin.token)
    expect(pending.status).toBe(200)

    const res = await releases('post', '/publish', admin.token).send({
      version: pending.body.suggestedVersion,
      changelog: 'First plants.',
      items: pending.body.changes.map(({ type, id }) => ({ type, id })),
    })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ version: '1.0.0', isLive: true, counts: { plants: 2, records: 2 } })
    expect((await releases('get', '', admin.token)).body.meta.total).toBe(1)
    expect((await releases('get', '/1.0.0', admin.token)).body.items.length).toBeGreaterThan(0)
  })
})

describe('the published version', () => {
  test('says which version it is, on every answer', async () => {
    const res = await get('/release')

    expect(res.body.release).toMatchObject({ version: '1.0.0', changelog: 'First plants.' })
    expect(res.body.release.publishedAt).toBeDefined()
    expect(res.headers).toMatchObject({ 'x-geoflora-release': '1.0.0', 'cache-control': 'no-cache' })
    expect((await get('/plants')).headers['x-geoflora-release']).toBe('1.0.0')
  })

  test('lets the public website read that header from another origin', async () => {
    const res = await get('/release').set('Origin', 'http://localhost:3000')

    expect(res.headers['access-control-expose-headers']).toContain('X-GeoFlora-Release')
  })

  test('lists plants by name with what a card needs', async () => {
    const res = await get('/plants')

    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 2 })
    expect(res.body.data.map(plant => plant.slug)).toEqual(['lagundi', 'sambong'])
    expect(res.body.data[0]).toEqual({
      slug: 'lagundi',
      englishName: 'Chaste tree',
      tagalogName: 'Lagundi',
      scientificName: lagundi.scientificName,
      summary: 'A short summary.',
      partsUsed: ['Leaf'],
      isToxic: false,
      thumbUrl: `/api/media/${images.thumbFileId}`,
    })
    expect((await get('/plants', { limit: 1, page: 2, sort: 'name' })).body.data[0].slug).toBe('sambong')
    expect((await get('/plants', { sort: '-name' })).body.data[0].slug).toBe('sambong')
  })

  test.each([
    [{ q: 'lagu' }, ['lagundi']],
    [{ q: 'CAMPHOR' }, ['sambong']],
    [{ q: 'dangla' }, ['lagundi']],
    [{ q: '.*' }, []],
    [{ toxic: 'true' }, ['sambong']],
    [{ toxic: 'false' }, ['lagundi']],
    [{ part: 'Seed' }, ['sambong']],
    [{ province: 'PH-AAA' }, ['lagundi']],
    [{ province: 'PH-ZZZ' }, []],
  ])('filters plants by %j', async (query, slugs) => {
    const res = await get('/plants', query)

    expect(res.body.data.map(plant => plant.slug)).toEqual(slugs)
  })

  test.each([{ limit: 101 }, { page: 0 }, { toxic: 'yes' }, { sort: 'password' }])('refuses %j', async query => {
    expect((await get('/plants', query)).status).toBe(400)
  })

  test('shows one plant with its picture and sources', async () => {
    const res = await get('/plants/lagundi')

    expect(res.body).toMatchObject({
      slug: 'lagundi',
      description: 'A description.',
      imageUrl: `/api/media/${images.imageFileId}`,
      sources: [{ title: 'Field guide', author: 'R. Santos', year: 2020, type: 'Book', sections: ['basic', 'overview'] }],
    })
    expect(res.body).not.toHaveProperty('imageFileId')
    expect(res.body).not.toHaveProperty('sourceLinks')
    const toxic = await get('/plants/sambong')
    expect(toxic.body).toMatchObject({ isToxic: true, toxicWarningText: 'Do not eat the seed.' })
    expect(toxic.body).not.toHaveProperty('preparationNotes')
    expect((await get('/plants/secret-draft')).status).toBe(404)
  })

  test('serves the picture to anyone now', async () => {
    const res = await request(app).get(`/api/media/${images.thumbFileId}`)

    expect(res.status).toBe(200)
  })

  test('pins the exact points', async () => {
    const res = await get('/map/pins', { province: 'PH-AAA' })

    expect(res.body.meta).toEqual({ total: 1 })
    expect(res.body.data[0]).toEqual({
      location: { type: 'Point', coordinates: [120.5, 14.5] },
      plantSlug: 'lagundi',
      provinceCode: 'PH-AAA',
      sourceType: 'Manual',
      sourceLabel: 'Herbarium sheet',
      observationYear: 2024,
      verificationFlag: 'unverified',
      license: 'CC0 1.0',
    })
  })

  test.each([
    [{}, 2],
    [{ plant: 'lagundi' }, 2],
    [{ plant: 'sambong' }, 0],
    [{ verified: 'true' }, 1],
    [{ verified: 'false' }, 1],
    [{ bbox: '122,14,123,15' }, 1],
    [{ bbox: '100,0,101,1' }, 0],
  ])('filters pins by %j', async (query, total) => {
    expect((await get('/map/pins', query)).body.meta.total).toBe(total)
  })

  test.each(['1,2,3', 'a,b,c,d', '123,14,122,15', '0,0,999,10'])('refuses the box %s', async bbox => {
    expect((await get('/map/pins', { bbox })).status).toBe(400)
  })

  test('counts records by province in the shape the map reads', async () => {
    const res = await get('/map/provinces')

    expect(res.body.accessed).toMatch(/^\d{4}-\d\d-\d\d$/)
    expect(res.body.sources['herbarium-1']).toEqual({ title: 'Herbarium One', url: 'https://example.org/one' })
    expect(res.body.sources['Community sighting']).toEqual({ title: 'Community sighting', url: '' })
    expect(res.body.provinces.find(province => province.id === 'PH-AAA')).toEqual({
      id: 'PH-AAA',
      name: 'West Square',
      records: [{ species: 'lagundi', dataset: 'herbarium-1', license: 'CC0 1.0', years: { 2024: 1 } }],
    })
    expect((await get('/map/provinces', { plant: 'sambong' })).body.provinces).toEqual([])
    expect((await get('/map/provinces', { plant: String(lagundi._id) })).body.provinces).toHaveLength(2)
  })

  test('lists sources and safety warnings', async () => {
    const sources = await get('/sources', { type: 'Bulletin' })
    expect(sources.body.data).toEqual([{ title: 'Safety bulletin', type: 'Bulletin' }])
    expect((await get('/sources', { q: 'santos' })).body.meta.total).toBe(1)

    const warnings = await get('/settings/warnings')
    expect(warnings.body.data).toEqual([
      { key: 'general', title: 'Do not self-medicate', body: 'Ask a doctor.', type: 'general', appliesTo: [] },
    ])
  })

  test('never names a person', async () => {
    const paths = ['/release', '/plants', '/plants/lagundi', '/map/pins', '/map/provinces', '/sources', '/settings/warnings']

    for (const path of paths) {
      const json = JSON.stringify((await get(path)).body)
      for (const hidden of ['Admin Person', admin.user.email, String(admin.user._id), 'User 0142']) {
        expect(json).not.toContain(hidden)
      }
    }
  })

  test('does not move when the working copies do', async () => {
    await Plant.updateOne({ _id: lagundi._id }, { summary: 'Edited after publishing.' })
    await Record.updateOne({ _id: record._id }, { removedAt: new Date() })

    expect((await get('/plants/lagundi')).body.summary).toBe('A short summary.')
    expect((await get('/map/pins')).body.meta.total).toBe(2)
  })
})

describe('after the next version and a rollback', () => {
  test('answers from whichever version is live', async () => {
    const published = await releases('post', '/publish', admin.token)
      .send({ version: '1.0.1', changelog: 'A record was removed.', items: [{ type: 'record', id: String(record._id) }] })
    expect(published.status).toBe(201)
    expect((await get('/map/pins')).body.meta.total).toBe(1)

    const rolledBack = await releases('post', '/1.0.0/rollback', admin.token).send({ reason: 'Removed by mistake.' })

    expect(rolledBack.status).toBe(200)
    const pins = await get('/map/pins')
    expect(pins.body.meta.total).toBe(2)
    expect(pins.headers['x-geoflora-release']).toBe('1.0.0')
  })
})

test('slows a client that asks too often', async () => {
  const limited = authApp({ publicPerMinute: 2 })
  const ask = () => request(limited).get('/api/public/release')

  await ask()
  await ask()
  const res = await ask()

  expect(res.status).toBe(429)
  expect(res.body.error.code).toBe('TOO_MANY_REQUESTS')
})
