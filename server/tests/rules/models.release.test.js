import { Release, ReleaseItem } from '../../models/index.js'
import { disconnectDb, freshDb, newId } from '../setup/db.js'

beforeAll(freshDb)
afterAll(disconnectDb)

const release = (over = {}) => ({ version: '1.0.0', changelog: 'First', publishedBy: newId(), ...over })
const recordSnapshot = { location: { type: 'Point', coordinates: [120.5, 14.5] }, sourceLabel: 'Field visit' }
const item = (over = {}) => ({
  releaseId: newId(), itemType: 'record', sourceEntityId: newId(), snapshot: recordSnapshot, ...over,
})

test('versions are unique and at most one release is live', async () => {
  await expect(new Release(release({ version: 'v1' })).validate()).rejects.toThrow('version')
  await Release.create(release({ isLive: true }))
  await expect(Release.create(release())).rejects.toMatchObject({ code: 11000 })
  await expect(Release.create(release({ version: '1.0.1', isLive: true }))).rejects.toMatchObject({ code: 11000 })
  await expect(Release.create(release({ version: '1.0.2' }))).resolves.toBeDefined()
})

test('a record item keeps its exact point', async () => {
  const saved = await ReleaseItem.create(item())
  expect(saved.snapshot.location).toEqual(recordSnapshot.location)
  await expect(new ReleaseItem(item({ snapshot: { sourceLabel: 'Field visit' } })).validate()).rejects.toThrow('snapshot')
})

test('other item types save without a point', async () => {
  const snapshot = { title: 'A study', author: 'Cruz, J.' }
  await expect(ReleaseItem.create(item({ itemType: 'source', snapshot }))).resolves.toBeDefined()
})

test.each([
  { userId: newId() },
  { submittedBy: newId() },
  { email: 'a@example.test' },
  { review: { reviewerId: newId() } },
  { comments: [{ displayName: 'Staff' }] },
])('refuses a snapshot that names a person %#', async extra => {
  await expect(new ReleaseItem(item({ snapshot: { ...recordSnapshot, ...extra } })).validate()).rejects.toThrow('identity')
})

test('a published item cannot be changed', async () => {
  const saved = await ReleaseItem.create(item())

  await ReleaseItem.updateOne({ _id: saved._id }, { snapshot: { sourceLabel: 'Changed' } })
  const loaded = await ReleaseItem.findById(saved._id)
  loaded.snapshot = { sourceLabel: 'Changed' }
  await loaded.save()

  expect((await ReleaseItem.findById(saved._id)).snapshot.sourceLabel).toBe('Field visit')
})

test('only record items are in the map index', async () => {
  const indexes = await ReleaseItem.collection.indexes()
  expect(indexes).toEqual(expect.arrayContaining([expect.objectContaining({
    key: { 'snapshot.location': '2dsphere' }, partialFilterExpression: { itemType: 'record' },
  })]))
})
