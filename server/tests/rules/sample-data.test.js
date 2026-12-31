import { CredentialRequest, NameIssue, Plant, Province, Record, Release, ReleaseItem, Sighting, User } from '../../models/index.js'
import { seedSampleData } from '../../scripts/sample-data.js'
import { seedTestAccounts } from '../../scripts/seed-test-accounts.js'
import { seed } from '../../scripts/seed.js'
import { pendingChanges } from '../../services/release.service.js'
import { disconnectDb, freshDb } from '../setup/db.js'
import { testUri } from '../setup/testDb.js'

const local = { nodeEnv: 'test', mongodbUri: testUri }

beforeEach(freshDb)
afterAll(disconnectDb)

test('leaves something to look at on every screen, however often it runs', async () => {
  await seedTestAccounts(local)
  await seed()
  await seedSampleData(local)
  await seedSampleData(local)

  expect(await Province.countDocuments()).toBe(39)
  const release = await Release.findOne({ isLive: true })
  expect(release.version).toBe('1.0.0')
  expect(await ReleaseItem.countDocuments({ releaseId: release._id, itemType: 'plant' })).toBe(10)
  expect(await ReleaseItem.countDocuments({ releaseId: release._id, itemType: 'record' })).toBe(10)

  const plants = await Plant.find()
  expect(plants).toHaveLength(10)
  expect(plants.every(plant => plant.status === 'published')).toBe(true)
  for (const plant of plants) {
    expect(plant.completeness).toBe(100)
    expect(plant.cultivation?.planting?.length).toBeGreaterThan(10)
    expect(plant.cultivation?.maintenance?.length).toBeGreaterThan(10)
  }
  const records = await Record.find()
  expect(records).toHaveLength(13)
  expect(records.every(record => record.verificationFlag === 'unverified')).toBe(true)
  expect(await Record.countDocuments({ status: 'in_admin_review' })).toBe(1)
  expect(await Record.countDocuments({ status: 'in_verifier_review' })).toBe(1)
  expect(await Sighting.countDocuments()).toBe(3)
  expect(await NameIssue.countDocuments()).toBe(1)
  expect(await CredentialRequest.countDocuments({ status: 'pending' })).toBe(1)

  const admin = await User.findOne({ email: 'admin@geoflora.test' })
  const { changes, checks } = await pendingChanges(admin)
  expect(changes.map(change => change.type)).toEqual(['record'])
  expect(checks.every(check => check.passed)).toBe(true)
})

test('only writes to a local database outside production', async () => {
  await expect(seedSampleData({ ...local, nodeEnv: 'production' })).rejects.toThrow('production')
  await expect(seedSampleData({ ...local, mongodbUri: 'mongodb+srv://cluster.example.net/db' })).rejects.toThrow('not a local')
  expect(await Plant.countDocuments()).toBe(0)
})