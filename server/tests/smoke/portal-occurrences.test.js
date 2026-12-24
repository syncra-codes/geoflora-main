// Occurrence imports: what GBIF and iNaturalist know about the chosen plants, held for an Admin to decide.
import request from 'supertest'
import { ImportBatch, Record } from '../../models/index.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb, newId } from '../setup/db.js'
import { fakeServices, gbifMatch, gbifRow, inatRow, taxon } from '../setup/occurrences.js'
import { freshWorkflowDb, makePlant } from '../setup/workflow.js'

const tokens = { nobody: 'not-a-token' }
const INAT = 'https://www.inaturalist.org/observations/'
let lagundi
let sambong
let nameless

const BOTH = ['GBIF', 'iNaturalist']
const data = (changes = {}) => ({
  gbif: {
    match: { 'Vitex negundo': gbifMatch(1), 'Vitex paniculata': gbifMatch(2, { status: 'SYNONYM' }) },
    rows: { 1: [gbifRow(101)] },
    datasets: { 'herbarium-1': 'National Herbarium' },
    ...changes.gbif,
  },
  inaturalist: {
    taxa: {
      'Vitex negundo': [
        taxon(12, 'Vitex negundo cannabifolia', { rank: 'variety', matched_term: 'Vitex negundo cannabifolia' }),
        taxon(11, 'Vitex negundo'),
      ],
    },
    rows: { 11: [inatRow(501)] },
    ...changes.inaturalist,
  },
  down: changes.down,
  titles: changes.titles,
  onCall: changes.onCall,
})

const quick = fake => ({ fetch: fake.fetch, timeoutMs: 5000, titleTimeoutMs: 1000, budgetMs: 60_000, pauseMs: 0, maxRowsPerName: 600 })
const appWith = (changes, occurrence = {}) => {
  const fake = fakeServices(data(changes))
  return { app: authApp({ occurrence: { ...quick(fake), ...occurrence } }), calls: fake.calls }
}
const run = (app, body = {}, token = tokens.admin) => request(app).post('/api/portal/admin/imports/occurrences')
  .set(bearer(token)).send({ plantIds: [String(lagundi._id)], sources: BOTH, ...body })
const decide = (app, batch, decision, rowIds) => request(app)
  .post(`/api/portal/admin/imports/${batch.id}/${decision}`).set(bearer(tokens.admin)).send({ rowIds })
const reportOf = (res, source) => res.body.report.sources.find(entry => entry.source === source)

beforeAll(async () => {
  await freshWorkflowDb()
  const app = authApp()
  for (const [name, role] of [['admin', 'super_admin'], ['verifier', 'admin']]) {
    tokens[name] = (await signIn(app, await createUser({ role }))).token
  }
  lagundi = await makePlant({
    tagalogName: 'Lagundi', scientificName: 'Vitex negundo L.', scientificSynonyms: ['Vitex paniculata'],
  })
  sambong = await makePlant({ tagalogName: 'Sambong', scientificName: 'Blumea balsamifera (L.) DC.' })
  nameless = await makePlant({ tagalogName: 'Walang pangalan', scientificName: '' })
})
afterAll(disconnectDb)
beforeEach(() => Promise.all([Record.deleteMany(), ImportBatch.deleteMany()]))

describe('running an occurrence import', () => {
  test('holds what both services know, with its attribution, and writes no record', async () => {
    const { app } = appWith()

    const res = await run(app)

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      origin: 'occurrence_fetch', sourceLabel: 'GBIF and iNaturalist', status: 'staged',
      counts: { total: 2, ready: 2, error: 0 },
    })
    expect(res.body.rows[0]).toMatchObject({
      sourceType: 'GBIF', sourceLabel: 'National Herbarium', datasetKey: 'herbarium-1',
      datasetTitle: 'National Herbarium', datasetUrl: 'https://www.gbif.org/dataset/herbarium-1',
      license: 'http://creativecommons.org/licenses/by/4.0/legalcode', year: 2022, namedPlace: 'Near the river',
      coordinateUncertaintyM: 30, plant: { id: String(lagundi._id) }, province: { code: 'PH-AAA' },
      location: { type: 'Point', coordinates: [120.5, 14.5] }, flag: 'ready',
    })
    expect(res.body.rows[1]).toMatchObject({
      sourceType: 'iNaturalist', datasetUrl: `${INAT}501`, license: 'cc-by', year: 2023,
      namedPlace: 'Behind the school', coordinateUncertaintyM: 12, flag: 'ready',
    })
    expect(res.body.report.sources.map(({ source, found }) => [source, found])).toEqual(
      [['GBIF', 1], ['iNaturalist', 1]])
    expect(await Record.countDocuments()).toBe(0)
    const get = await request(app).get(`/api/portal/admin/imports/${res.body.id}`).set(bearer(tokens.admin))
    expect(get.body).toEqual(res.body)
  })

  test('keeps nothing about who observed it', async () => {
    const res = await run(appWith().app)

    const stored = JSON.stringify(await ImportBatch.findById(res.body.id).lean())
    expect(stored).not.toMatch(/juan/i)
    expect(JSON.stringify(res.body)).not.toMatch(/juan/i)
  })

  test('asks only about the chosen plants, in Luzon, under a generic client name', async () => {
    const { app, calls } = appWith()

    await run(app)

    const to = path => calls.filter(call => call.url.pathname === path)
    expect(to('/v1/species/match').map(call => call.query.name)).toEqual(['Vitex negundo', 'Vitex paniculata'])
    const [search] = to('/v1/occurrence/search')
    expect(search.query).toMatchObject({ taxonKey: '1', country: 'PH', hasCoordinate: 'true' })
    const [south, north] = search.query.decimalLatitude.split(',').map(Number)
    const [west, east] = search.query.decimalLongitude.split(',').map(Number)
    // The made-up Luzon squares span 14 to 15 north and 120 to 123 east, with room for the coast.
    expect([south, north, west, east].map(Math.round)).toEqual([14, 15, 120, 123])
    const [observations] = to('/v1/observations')
    expect(observations.query).toMatchObject({ taxon_id: '11', quality_grade: 'research' })
    for (const call of calls) {
      expect(call.options.headers['User-Agent']).toBe('plant-occurrence-import/1.0')
      expect(String(call.url)).not.toMatch(/geoflora/i)
    }
  })

  test('marks what was found under a synonym for a closer look', async () => {
    const { app } = appWith({ gbif: { rows: { 2: [gbifRow(201, { year: 2019 })] } } })

    const res = await run(app, { sources: ['GBIF'] })

    expect(res.body.rows.map(row => [row.flag, row.reason])).toEqual([['closer', 'Matched by a scientific synonym.']])
  })

  test.each([
    ['only its genus', { matchType: 'HIGHERRANK', rank: 'GENUS', usageKey: 9 }],
    ['a near spelling', { matchType: 'FUZZY', rank: 'SPECIES', usageKey: 9 }],
  ])('does not search when GBIF knows %s', async (_label, match) => {
    const { app, calls } = appWith({ gbif: { match: { 'Vitex negundo': match }, rows: { 9: [gbifRow(1)] } } })

    const res = await run(app, { sources: ['GBIF'] })

    expect(calls.map(call => call.url.pathname)).not.toContain('/v1/occurrence/search')
    expect(res.body).toMatchObject({ status: 'closed', rows: [] })
    expect(reportOf(res, 'GBIF').unknown).toEqual(['Lagundi'])
  })

  test('drops points outside Luzon and cultivated specimens, and refuses hidden ones', async () => {
    const { app } = appWith({
      gbif: {
        rows: {
          1: [
            gbifRow(1, { decimalLongitude: 130 }),
            gbifRow(2, { decimalLatitude: 10.5, decimalLongitude: 123.5 }),
            gbifRow(3, { basisOfRecord: 'LIVING_SPECIMEN' }),
            gbifRow(4, { informationWithheld: 'Coordinates rounded to protect the site' }),
          ],
        },
      },
      inaturalist: { rows: { 11: [inatRow(5, { obscured: true }), inatRow(6, { taxon_geoprivacy: 'obscured' })] } },
    })

    const res = await run(app)

    expect(res.body.rows.map(row => [row.sourceType, row.flag, row.location])).toEqual([
      ['GBIF', 'error', undefined], ['iNaturalist', 'error', undefined], ['iNaturalist', 'error', undefined],
    ])
  })

  test('takes an iNaturalist observation that GBIF repeats only once', async () => {
    const repeated = gbifRow(9, {
      datasetKey: 'inat', references: `${INAT}501`, decimalLatitude: 14.7, decimalLongitude: 120.7, year: 2023,
    })
    const { app } = appWith({ gbif: { rows: { 1: [repeated] } } })

    const both = await run(app)
    const gbifOnly = await run(app, { sources: ['GBIF'] })

    expect(both.body.rows.map(row => row.sourceType)).toEqual(['iNaturalist'])
    expect(gbifOnly.body.rows.map(row => [row.sourceType, row.datasetUrl])).toEqual([['GBIF', `${INAT}501`]])

    await decide(app, both.body, 'accept', [both.body.rows[0].id])
    const later = await run(app, { sources: ['GBIF'] })
    expect(later.body.rows.map(row => [row.flag, row.reason])).toEqual([['duplicate', 'May already be on the map.']])
  })

  test('reads every page, up to the limit for one name', async () => {
    const rows = [1, 2, 3, 4, 5].map(id => gbifRow(id, { year: 2000 + id }))
    const observations = [1, 2, 3].map(id => inatRow(id, { observed_on: `${2010 + id}-01-01` }))
    const changes = { gbif: { rows: { 1: rows } }, inaturalist: { rows: { 11: observations } } }

    const all = await run(appWith(changes, { pageSize: 2 }).app)
    const cut = await run(appWith(changes, { pageSize: 2, maxRowsPerName: 4 }).app)

    expect(all.body.counts.total).toBe(8)
    expect(all.body.report.sources.map(source => source.more)).toEqual([false, false])
    expect(cut.body.counts.total).toBe(7)
    expect(reportOf(cut, 'GBIF').more).toBe(true)
  })

  test('says so when the run holds more rows than one import may', async () => {
    const fake = fakeServices(data())
    const app = authApp({ importMaxRows: 1, occurrence: quick(fake) })

    const res = await run(app)

    expect(res.body.rows.map(row => row.sourceType)).toEqual(['GBIF'])
    expect(res.body.report.sources.map(source => [source.source, source.more])).toEqual(
      [['GBIF', false], ['iNaturalist', true]])
  })

  test.each(['refused', 'silent'])('keeps the rows when the dataset titles are %s, and says so', async titles => {
    const res = await run(appWith({ titles }, { titleTimeoutMs: 50 }).app, { sources: ['GBIF'] })

    expect(res.status).toBe(201)
    expect(res.body.rows[0]).toMatchObject({
      flag: 'ready', sourceLabel: 'GBIF', datasetKey: 'herbarium-1',
      datasetUrl: 'https://www.gbif.org/dataset/herbarium-1',
    })
    expect(res.body.rows[0].datasetTitle).toBeUndefined()
    expect(reportOf(res, 'GBIF').untitled).toBe(1)
  })

  test('stops asking for titles once a whole round of them fails', async () => {
    const rows = Array.from({ length: 12 }, (_, index) =>
      gbifRow(index + 1, { datasetKey: `set-${index}`, year: 2000 + index }))
    const { app, calls } = appWith({ titles: 'refused', gbif: { rows: { 1: rows } } })

    const res = await run(app, { sources: ['GBIF'] })

    expect(res.body.counts.total).toBe(12)
    expect(calls.filter(call => call.url.pathname.startsWith('/v1/dataset/'))).toHaveLength(5)
  })

  test('reports a service that fails and keeps what the other found', async () => {
    const res = await run(appWith({ down: ['api.gbif.org'] }).app)

    expect(res.status).toBe(201)
    expect(res.body.rows.map(row => row.sourceType)).toEqual(['iNaturalist'])
    expect(reportOf(res, 'GBIF')).toMatchObject({ found: 0, failed: ['Lagundi'] })
  })

  test('answers 502, and stages nothing, when neither can be reached', async () => {
    const res = await run(appWith({ down: ['api.gbif.org', 'api.inaturalist.org'] }).app)

    expect(res.status).toBe(502)
    expect(res.body.error.code).toBe('SOURCE_UNAVAILABLE')
    expect(await ImportBatch.countDocuments()).toBe(0)
  })

  test('stops when its time is up and says which plants were not checked', async () => {
    let clock = 0
    const { app } = appWith({ onCall: () => { clock += 40_000 } }, { now: () => clock, budgetMs: 90_000 })

    const res = await run(app, { plantIds: [String(lagundi._id), String(sambong._id)], sources: ['GBIF'] })

    expect(res.status).toBe(201)
    expect(reportOf(res, 'GBIF').notChecked).toEqual(['Lagundi', 'Sambong'])
    expect(res.body.rows).toHaveLength(1)
  })

  test('names the plants it cannot search for', async () => {
    const res = await run(appWith().app, { plantIds: [String(lagundi._id), String(nameless._id)] })

    expect(res.body.report.noScientificName).toEqual(['Walang pangalan'])
  })

  test.each([
    ['no scientific name at all', () => ({ plantIds: [String(nameless._id)] })],
    ['a plant that does not exist', () => ({ plantIds: [String(newId())] })],
    ['no plants', () => ({ plantIds: [] })],
    ['no sources', () => ({ sources: [] })],
    ['a source it does not know', () => ({ sources: ['Wikipedia'] })],
  ])('is refused with %s', async (_label, body) => {
    const { app, calls } = appWith()

    const res = await run(app, body())

    expect(res.status).toBe(400)
    expect(calls).toHaveLength(0)
  })

  test.each([['verifier', 403], ['nobody', 401]])('is closed to the %s', async (who, status) => {
    const { app, calls } = appWith()

    expect((await run(app, {}, tokens[who])).status).toBe(status)
    expect(calls).toHaveLength(0)
  })
})

describe('accepting occurrences', () => {
  test('puts records in the Admin review queue', async () => {
    const { app } = appWith()
    const batch = (await run(app)).body

    const res = await decide(app, batch, 'accept', batch.rows.map(row => row.id))

    expect(res.body).toMatchObject({ status: 'closed', counts: { accepted: 2 } })
    const records = await Record.find().sort({ sourceType: 1 })
    expect(records.map(record => [record.sourceType, record.status])).toEqual(
      [['GBIF', 'in_admin_review'], ['iNaturalist', 'in_admin_review']])
    expect(records.every(record => record.submittedAt && record.stageEnteredAt)).toBe(true)
    expect(records[0]).toMatchObject({
      datasetTitle: 'National Herbarium', sourceLabel: 'National Herbarium', verificationFlag: 'unverified',
    })
  })
})
