// Spreadsheet imports: rows are checked and held, and only the ones an Admin accepts become records.
import { jest } from '@jest/globals'
import request from 'supertest'
import { AuditLog, ImportBatch, NameIssue, Province, Record } from '../../models/index.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb, newId } from '../setup/db.js'
import { xlsx, zip } from '../setup/spreadsheet.js'
import { freshWorkflowDb, makePlant, makeRecord } from '../setup/workflow.js'

const app = authApp()
// An undefined token would fall back to the Admin's, so signed out is a token nobody issued.
const tokens = { nobody: 'not-a-token' }
let plant

const HEADER = ['Plant', 'Province', 'Municipality', 'Source type', 'Source', 'Year', 'Confidence', 'Latitude', 'Longitude']
// One row of the on-screen template, as the columns it changes.
const row = (changes = {}) => {
  const values = {
    Plant: 'Lagundi', Province: 'West Square', Municipality: 'Balanga', 'Source type': 'Herbarium',
    Source: 'Herbarium sheet', Year: 2024, Confidence: 'high', Latitude: 14.5, Longitude: 120.5, ...changes,
  }
  return HEADER.map(name => values[name])
}
const sheet = (...rows) => xlsx([HEADER, ...rows])

const upload = (file, name = 'records.xlsx', token = tokens.admin, target = app) => {
  const req = request(target).post('/api/portal/admin/imports/excel').set(bearer(token))
  return file ? req.attach('file', Buffer.from(file), name) : req
}
const get = (id, token = tokens.admin) => request(app).get(`/api/portal/admin/imports/${id}`).set(bearer(token))
const decide = (id, decision, rowIds, token = tokens.admin) =>
  request(app).post(`/api/portal/admin/imports/${id}/${decision}`).set(bearer(token)).send({ rowIds })

beforeAll(async () => {
  await freshWorkflowDb()
  const staff = {
    admin: { role: 'super_admin', displayName: 'Admin Person' },
    verifier: { role: 'admin' },
    watcher: { role: 'super_admin', accessLevel: 'read_only' },
  }
  for (const [name, fields] of Object.entries(staff)) {
    tokens[name] = (await signIn(app, await createUser(fields))).token
  }
  plant = await makePlant({
    englishName: 'Chaste tree', tagalogName: 'Lagundi', scientificName: 'Vitex negundo L.',
    scientificSynonyms: ['Vitex paniculata'], localNames: ['Dangla'],
  })
})
afterAll(disconnectDb)
beforeEach(async () => {
  await Promise.all([Record.deleteMany(), ImportBatch.deleteMany(), NameIssue.deleteMany()])
})

describe('staging a spreadsheet', () => {
  test('holds the rows and writes no record', async () => {
    const res = await upload(sheet(row(), row({ Municipality: 'Orani', Longitude: 120.6 })))

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      origin: 'excel', status: 'staged', fileName: 'records.xlsx',
      counts: { total: 2, ready: 2, duplicate: 0, closer: 0, error: 0, accepted: 0, rejected: 0 },
    })
    expect(res.body.rows[0]).toMatchObject({
      rowNumber: 2, plantName: 'Lagundi', plant: { id: String(plant._id), englishName: 'Chaste tree' },
      province: { code: 'PH-AAA', name: 'West Square' }, municipality: 'Balanga', year: 2024, confidence: 'high',
      location: { type: 'Point', coordinates: [120.5, 14.5] }, sourceType: 'Excel', sourceLabel: 'Herbarium sheet',
      flag: 'ready', decision: 'pending',
    })
    expect(await Record.countDocuments()).toBe(0)
    expect((await get(res.body.id)).body).toEqual(res.body)
    expect(await AuditLog.countDocuments({ action: 'import.stage', targetId: res.body.id })).toBe(1)
  })

  test('matches any name the catalog holds, and marks a synonym for a closer look', async () => {
    const res = await upload(sheet(
      row({ Plant: 'chaste TREE' }),
      row({ Plant: 'Dangla', Municipality: 'Orani' }),
      row({ Plant: 'Vitex negundo', Municipality: 'Pilar' }),
      row({ Plant: 'Vitex paniculata', Municipality: 'Hermosa' }),
    ))

    expect(res.body.rows.map(r => r.flag)).toEqual(['ready', 'ready', 'ready', 'closer'])
    expect(res.body.rows.every(r => r.plant.id === String(plant._id))).toBe(true)
  })

  test('marks a row whose province is not where its point is', async () => {
    const res = await upload(sheet(row({ Province: 'East Square' })))

    expect(res.body.rows[0]).toMatchObject({ flag: 'closer', province: { code: 'PH-AAA' } })
    expect(res.body.rows[0].reason).toMatch(/East Square/)
  })

  test.each([
    ['no coordinates', { Latitude: '', Longitude: '' }, /coordinates/i],
    ['coordinates that are not numbers', { Latitude: 'north' }, /coordinates/i],
    ['coordinates out of range', { Latitude: 95 }, /range/i],
    ['a point outside Luzon', { Longitude: 130 }, /Luzon/],
    ['a point in the Visayas', { Latitude: 10.5, Longitude: 123.5 }, /Luzon/],
    ['no plant', { Plant: '' }, /plant/i],
    ['a year that is not one', { Year: 'last year' }, /year/i],
    ['a confidence that is not offered', { Confidence: 'certain' }, /confidence/i],
    ['no source', { Source: '', 'Source type': '' }, /source|comes from/i],
  ])('cannot accept a row with %s', async (_label, changes, reason) => {
    const res = await upload(sheet(row(changes)))

    expect(res.status).toBe(201)
    expect(res.body.rows[0].flag).toBe('error')
    expect(res.body.rows[0].reason).toMatch(reason)
  })

  test('asks about an unknown plant name once', async () => {
    const res = await upload(sheet(row({ Plant: 'Tawa-tawa' }), row({ Plant: 'tawa-tawa', Municipality: 'Orani' })))

    expect(res.body.rows.map(r => [r.flag, r.reason])).toEqual([
      ['error', 'Plant not found in catalog.'], ['error', 'Plant not found in catalog.'],
    ])
    const issues = await NameIssue.find()
    expect(issues.map(i => [i.label, i.datasetRow, i.status])).toEqual([['Tawa-tawa', 2, 'open']])
  })

  test('refuses a name two plants share', async () => {
    const twins = await Promise.all([makePlant({ tagalogName: 'Kambal' }), makePlant({ tagalogName: 'Kambal' })])
    const res = await upload(sheet(row({ Plant: 'Kambal' })))

    expect(res.body.rows[0]).toMatchObject({ flag: 'error', reason: 'More than one catalog plant has this name.' })
    expect(res.body.rows[0].plant).toBeUndefined()
    await Promise.all(twins.map(twin => twin.deleteOne()))
  })

  test('marks what may already be on the map, or twice in the file', async () => {
    await makeRecord({ plantId: plant._id, municipality: 'BALANGA', sourceType: 'Excel', observationYear: 2024 })

    const res = await upload(sheet(
      row(),
      row({ Municipality: 'Orani' }),
      row({ Municipality: 'orani', Latitude: 14.51 }),
      row({ Municipality: 'Orani', Year: 2023 }),
    ))

    expect(res.body.rows.map(r => r.flag)).toEqual(['duplicate', 'ready', 'duplicate', 'ready'])
  })

  test('keeps nothing about who observed it', async () => {
    const file = xlsx([[...HEADER, 'recordedBy', 'Email'], [...row(), 'Juan Observer', 'juan@example.test']])

    const res = await upload(file)

    const stored = JSON.stringify(await ImportBatch.findById(res.body.id).lean())
    expect(stored).not.toMatch(/Juan|example\.test/)
    expect(JSON.stringify(res.body)).not.toMatch(/Juan|example\.test/)
  })

  test('reads a CSV with quoted commas and a byte order mark', async () => {
    const csv = `\uFEFF${HEADER.join(',')}\r\nLagundi,West Square,"Balanga, Poblacion",Book,"Flora, vol. 2",2024,Low,14.5,120.5\r\n\r\n`

    const res = await upload(csv, 'records.csv')

    expect(res.body.rows).toHaveLength(1)
    expect(res.body.rows[0]).toMatchObject({
      flag: 'ready', municipality: 'Balanga, Poblacion', sourceLabel: 'Flora, vol. 2', confidence: 'low',
    })
  })

  test('reads a GBIF download, keeping its attribution', async () => {
    const header = ['gbifID', 'datasetKey', 'species', 'scientificName', 'stateProvince', 'locality', 'decimalLatitude',
      'decimalLongitude', 'coordinateUncertaintyInMeters', 'year', 'license', 'recordedBy', 'informationWithheld']
    const line = changes => header.map(name => ({
      gbifID: '1', datasetKey: 'abc-123', species: 'Vitex negundo', scientificName: 'Vitex negundo L.',
      stateProvince: 'West Square', locality: 'Road to "the" falls', decimalLatitude: '14.5',
      decimalLongitude: '120.5', coordinateUncertaintyInMeters: '30', year: '2022', license: 'CC_BY_4_0',
      recordedBy: 'Juan Observer', informationWithheld: '', ...changes,
    })[name]).join('\t')
    const file = [header.join('\t'), line(), line({ year: '2021', species: '' }),
      line({ year: '2020', informationWithheld: 'Coordinate uncertainty increased at the observer’s request' })]
      .join('\n')

    const res = await upload(file, 'occurrence.csv')

    expect(res.body.sourceLabel).toBe('GBIF export')
    expect(res.body.rows.map(r => r.flag)).toEqual(['ready', 'ready', 'error'])
    expect(res.body.rows[2].reason).toMatch(/hidden|exact/i)
    expect(res.body.rows[0]).toMatchObject({
      sourceType: 'GBIF', sourceLabel: 'GBIF', datasetKey: 'abc-123', license: 'CC_BY_4_0',
      datasetUrl: 'https://www.gbif.org/dataset/abc-123', coordinateUncertaintyM: 30,
      namedPlace: 'Road to "the" falls',
    })
    expect(JSON.stringify(res.body)).not.toMatch(/Juan/)
  })

  test('reads an iNaturalist export and refuses hidden locations', async () => {
    const header = 'id,observed_on,user_login,scientific_name,place_guess,latitude,longitude,positional_accuracy,'
      + 'coordinates_obscured,geoprivacy,license,url'
    const line = (id, obscured, privacy) =>
      `${id},2023-05-0${id},juan_obs,Vitex negundo,Near the river,14.5,120.5,12,${obscured},${privacy},CC-BY,`
      + `https://www.inaturalist.org/observations/${id}`
    const file = [header, line(1, 'false', ''), line(2, 'true', ''), line(3, 'false', 'private')].join('\n')

    const res = await upload(file, 'observations.csv')

    expect(res.body.sourceLabel).toBe('iNaturalist export')
    expect(res.body.rows.map(r => r.flag)).toEqual(['ready', 'error', 'error'])
    expect(res.body.rows[0]).toMatchObject({
      sourceType: 'iNaturalist', sourceLabel: 'iNaturalist', year: 2023, license: 'CC-BY',
      datasetUrl: 'https://www.inaturalist.org/observations/1', coordinateUncertaintyM: 12,
    })
    expect(JSON.stringify(res.body)).not.toMatch(/juan_obs/)
  })
})

describe('refused uploads', () => {
  const refused = async (res, status, message) => {
    expect(res.status).toBe(status)
    expect(JSON.stringify(res.body.error)).toMatch(message)
    expect(await ImportBatch.countDocuments()).toBe(0)
  }

  test.each([
    ['a macro workbook', () => sheet(row()), 'records.xlsm', /\.xlsx or \.csv/],
    ['macros renamed to .xlsx', () => xlsx([HEADER, row()], { 'xl/vbaProject.bin': 'x' }), 'a.xlsx', /macro/i],
    ['another kind of file', () => '%PDF-1.4', 'records.pdf', /\.xlsx or \.csv/],
    ['text named .xlsx', () => 'Plant,Latitude', 'records.xlsx', /could not be read/],
    ['a zip that is not a workbook', () => zip({ 'a.txt': 'hello' }), 'records.xlsx', /could not be read/],
    ['missing columns', () => xlsx([['Plant', 'Province'], ['Lagundi', 'West Square']]), 'a.xlsx', /Latitude/],
    ['no rows', () => xlsx([HEADER]), 'a.xlsx', /no rows/i],
    ['a broken CSV', () => `${HEADER.join(',')}\n"Lagundi`, 'a.csv', /could not be read/],
  ])('refuses %s', async (_label, file, name, message) => {
    await refused(await upload(file(), name), 400, message)
  })

  test('refuses a request with no file', async () => {
    await refused(await upload(), 400, /file/i)
  })

  test.each([
    ['too many rows', { importMaxRows: 2 }, () => sheet(row(), row(), row()), /2 rows/],
    ['a file over the size limit', { importMaxBytes: 100 }, () => sheet(row()), /too large/i],
    ['a workbook that unpacks too large', { importMaxExpandedBytes: 500 }, () => sheet(row()), /too large/i],
  ])('refuses %s', async (_label, limits, file, message) => {
    const small = authApp(limits)
    await refused(await upload(file(), 'a.xlsx', tokens.admin, small), 413, message)
  })
})

describe('deciding rows', () => {
  let batch
  let rowIds

  beforeEach(async () => {
    batch = (await upload(sheet(
      row({ Barangay: 'unused' }),
      row({ Municipality: 'Orani', 'Source type': 'iNaturalist' }),
      row({ Plant: 'Unknown plant' }),
    ))).body
    rowIds = batch.rows.map(r => r.id)
  })

  test('accepting a row makes it a draft record', async () => {
    const res = await decide(batch.id, 'accept', [rowIds[0]])

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'staged', counts: { accepted: 1, rejected: 0 } })
    const [record] = await Record.find()
    expect(res.body.rows[0]).toMatchObject({ decision: 'accepted', recordId: String(record._id) })
    expect(record).toMatchObject({
      status: 'draft', sourceType: 'Excel', sourceLabel: 'Herbarium sheet', verificationFlag: 'unverified',
      municipality: 'Balanga', observationYear: 2024, confidence: 'high',
    })
    expect(String(record.plantId)).toBe(String(plant._id))
    expect(String(record.importBatchId)).toBe(batch.id)
    expect(record.provinceId).toBeTruthy()
    expect([...record.location.coordinates]).toEqual([120.5, 14.5])
    const entry = await AuditLog.findOne({ action: 'import.accept', targetId: batch.id })
    expect(entry.metadata).toEqual({ count: 1 })
  })

  test('an accepted record is then found as a duplicate', async () => {
    await decide(batch.id, 'accept', [rowIds[0]])

    expect((await upload(sheet(row()))).body.rows[0].flag).toBe('duplicate')
  })

  test('accepting does not look up the province again, since staging did', async () => {
    const lookups = jest.spyOn(Province, 'findByPoint')

    await decide(batch.id, 'accept', [rowIds[0], rowIds[1]])

    expect(lookups).not.toHaveBeenCalled()
    lookups.mockRestore()
    expect((await Record.find()).every(record => record.provinceId)).toBe(true)
  })

  test('puts the rows back when a record cannot be written', async () => {
    const save = Record.prototype.save
    const failing = jest.spyOn(Record.prototype, 'save').mockImplementation(function () {
      return this.municipality === 'Orani' ? Promise.reject(new Error('disk full')) : save.call(this)
    })
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {})

    const res = await decide(batch.id, 'accept', [rowIds[0], rowIds[1]])

    failing.mockRestore()
    quiet.mockRestore()
    expect(res.status).toBe(500)
    expect(await Record.countDocuments()).toBe(0)
    expect((await get(batch.id)).body.rows.map(r => [r.decision, r.recordId])).toEqual(
      [['pending', undefined], ['pending', undefined], ['pending', undefined]])
  })

  test('rejecting writes nothing, and the batch closes when no row is waiting', async () => {
    await decide(batch.id, 'accept', [rowIds[0]])
    const res = await decide(batch.id, 'reject', [rowIds[1], rowIds[2]])

    expect(res.body).toMatchObject({ status: 'closed', counts: { accepted: 1, rejected: 2 } })
    expect(await Record.countDocuments()).toBe(1)
  })

  test.each([
    ['an error row', () => [rowIds[0], rowIds[2]]],
    ['a row already decided', () => [rowIds[0], rowIds[1]]],
  ])('refuses to accept %s, and writes none of the request', async (_label, ids) => {
    await decide(batch.id, 'reject', [rowIds[1]])

    const res = await decide(batch.id, 'accept', ids())

    expect(res.status).toBe(409)
    expect(await Record.countDocuments()).toBe(0)
  })

  test('refuses to decide a row twice', async () => {
    await decide(batch.id, 'accept', [rowIds[0]])

    expect((await decide(batch.id, 'accept', [rowIds[0]])).status).toBe(409)
    expect((await decide(batch.id, 'reject', [rowIds[0]])).status).toBe(409)
    expect(await Record.countDocuments()).toBe(1)
  })

  test('two accepts at once make one record', async () => {
    const results = await Promise.all([
      decide(batch.id, 'accept', [rowIds[0]]), decide(batch.id, 'accept', [rowIds[0]]),
    ])

    expect(results.map(res => res.status).sort()).toEqual([200, 409])
    expect(await Record.countDocuments()).toBe(1)
  })

  test('refuses rows that are not in the batch', async () => {
    expect((await decide(batch.id, 'accept', [String(newId())])).status).toBe(400)
    expect((await decide(batch.id, 'accept', [])).status).toBe(400)
    expect((await decide(String(newId()), 'accept', [rowIds[0]])).status).toBe(404)
  })

  test.each([['verifier', 403], ['watcher', 403], ['nobody', 401]])('is closed to the %s', async (who, status) => {
    expect((await decide(batch.id, 'accept', [rowIds[0]], tokens[who])).status).toBe(status)
    expect((await upload(sheet(row()), 'a.xlsx', tokens[who])).status).toBe(status)
    expect(await Record.countDocuments()).toBe(0)
  })

  test('lists recent batches newest first with counts and without row payloads', async () => {
    const second = (await upload(sheet(row({ Municipality: 'Pilar' })), 'second.xlsx')).body

    const res = await request(app).get('/api/portal/admin/imports?page=1&limit=10').set(bearer(tokens.admin))

    expect(res.status).toBe(200)
    expect(res.body.meta).toEqual({ page: 1, limit: 10, total: 2 })
    expect(res.body.data.map(item => item.id)).toEqual([second.id, batch.id])
    expect(res.body.data[0]).toMatchObject({
      origin: 'excel', fileName: 'second.xlsx', status: 'staged', counts: { total: 1, ready: 1 },
    })
    expect(res.body.data[0].rows).toBeUndefined()
    expect((await request(app).get('/api/portal/admin/imports').set(bearer(tokens.verifier))).status).toBe(403)
    expect((await request(app).get('/api/portal/admin/imports')).status).toBe(401)
  })
})
