import { ImportBatch, Province, Record, Sighting } from '../../models/index.js'
import { disconnectDb, freshDb, newId, testProvinces } from '../setup/db.js'

let west, east

beforeAll(async () => {
  await freshDb()
  ;[west, east] = await Province.create(testProvinces)
})
afterAll(disconnectDb)

const point = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat] })
const record = (over = {}) => ({
  plantId: newId(), location: point(120.5, 14.5), sourceLabel: 'Field visit', sourceType: 'Manual', ...over,
})
const sighting = (over = {}) => ({
  userId: newId(), submitterCode: 'User 0001', dateSeen: new Date('2026-12-01'), reportedPlantName: 'Lagundi',
  location: point(120.5, 14.5), imageFileId: newId(), thumbFileId: newId(), ...over,
})

describe.each([['record', Record, record], ['sighting', Sighting, sighting]])('%s location', (_name, Model, make) => {
  test('keeps the exact point and takes the province from it', async () => {
    const saved = await Model.create(make({ location: point(122.123456789, 14.987654321) }))

    expect(saved.location.coordinates.toObject()).toEqual([122.123456789, 14.987654321])
    expect(saved.provinceId).toEqual(east._id)
  })

  test.each([
    ['is missing', { location: undefined }, 'location'],
    ['has no coordinates', { location: { type: 'Point' } }, 'location'],
    ['has one number', { location: { type: 'Point', coordinates: [120.5] } }, 'location'],
    ['is out of range', { location: point(120.5, 94) }, 'location'],
    ['is in no province', { location: point(130, 5) }, 'location'],
    ['is outside Luzon', { location: point(123.5, 10.5) }, 'location'],
  ])('rejects a point that %s', async (_case, over, path) => {
    await expect(new Model(make(over)).validate()).rejects.toThrow(path)
  })

  test('rejects a province that does not contain the point', async () => {
    await expect(new Model(make({ provinceId: east._id })).validate()).rejects.toThrow('provinceId')
    await expect(new Model(make({ provinceId: west._id })).validate()).resolves.toBeUndefined()
  })

  test('moves province when the point moves', async () => {
    const saved = await Model.create(make())
    saved.location = point(122.5, 14.5)
    await saved.save()
    expect(saved.provinceId).toEqual(east._id)
  })

  test.each([
    { location: point(122.5, 14.5) },
    { $set: { provinceId: newId() } },
    { $set: { 'location.coordinates': [122.5, 14.5] } },
  ])('cannot be moved by an update query %#', async change => {
    const saved = await Model.create(make())
    await expect(Model.updateOne({ _id: saved._id }, change)).rejects.toThrow('save()')
    await expect(Model.findByIdAndUpdate(saved._id, change)).rejects.toThrow('save()')
  })

  test('has a geospatial index', async () => {
    const indexes = await Model.collection.indexes()
    expect(indexes).toEqual(expect.arrayContaining([expect.objectContaining({ key: { location: '2dsphere' } })]))
  })
})

test('allows for a rough coastline, but not for open sea', async () => {
  const justOff = await Record.create(record({ location: point(121.009, 14.5) })) // About 1 km out.

  expect(justOff.provinceId).toEqual(west._id)
  expect(justOff.location.coordinates.toObject()).toEqual([121.009, 14.5])
  await expect(new Record(record({ location: point(121.05, 14.5) })).validate()).rejects.toThrow('location')
})

test('a record never stores who sent it', async () => {
  const saved = await Record.create(record({ userId: newId(), submittedBy: 'Someone', email: 'a@example.test' }))
  const stored = await Record.collection.findOne({ _id: saved._id })

  expect(stored).not.toHaveProperty('userId')
  expect(stored).not.toHaveProperty('submittedBy')
  expect(stored).not.toHaveProperty('email')
  expect(saved.status).toBe('draft')
  expect(saved.verificationFlag).toBe('unverified')
})

test('a sighting needs its sender and photo, and a rejection needs a reason', async () => {
  await expect(new Sighting(sighting({ userId: undefined })).validate()).rejects.toThrow('userId')
  await expect(new Sighting(sighting({ imageFileId: undefined })).validate()).rejects.toThrow('imageFileId')
  await expect(new Sighting(sighting({ status: 'rejected' })).validate()).rejects.toThrow('rejectionReason')
  await expect(new Sighting(sighting({ status: 'rejected', rejectionReason: 'Blurry photo' })).validate())
    .resolves.toBeUndefined()
})

test('import rows need an exact point unless they are errors', async () => {
  const batch = rows => new ImportBatch({ origin: 'excel', sourceLabel: 'Sheet', uploadedBy: newId(), rows })

  await expect(batch([{ flag: 'ready' }]).validate()).rejects.toThrow('location')
  await expect(batch([{ flag: 'error' }]).validate()).resolves.toBeUndefined()
  await expect(batch([{ flag: 'ready', location: point(120.5, 14.5), provinceId: west._id }]).validate())
    .resolves.toBeUndefined()
})
