import { readFileSync } from 'node:fs'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { Province, User } from '../../models/index.js'
import { readBoundaries, seed } from '../../scripts/seed.js'
import { disconnectDb, freshDb, testProvinces } from '../setup/db.js'

const owner = { seedAdminEmail: 'Owner@Example.test', seedAdminPassword: 'owner-test-pass1', seedAdminName: 'Test Owner' }
const squares = {
  type: 'FeatureCollection',
  features: testProvinces.map(({ boundary, ...properties }) => ({ type: 'Feature', properties, geometry: boundary })),
}

beforeEach(freshDb)
afterAll(disconnectDb)

test('creates the owner and the provinces and nothing else, however often it runs', async () => {
  await seed(owner, { boundaries: squares })
  await seed(owner, { boundaries: squares })

  const counts = {}
  for (const [name, model] of Object.entries(mongoose.models)) counts[name] = await model.countDocuments()
  const filled = Object.fromEntries(Object.entries(counts).filter(([, count]) => count))
  expect(filled).toEqual({ Province: 3, User: 1 })
})

test('the owner is an active Super Admin with a hashed password', async () => {
  await seed(owner, { boundaries: squares })
  const user = await User.findOne().select('+passwordHash')

  expect(user).toMatchObject({
    email: 'owner@example.test', displayName: 'Test Owner', role: 'super_admin', isOwner: true, status: 'active',
  })
  expect(user.passwordHash).not.toContain(owner.seedAdminPassword)
  expect(await bcrypt.compare(owner.seedAdminPassword, user.passwordHash)).toBe(true)
})

test('asks for the owner details only while there is no owner', async () => {
  await expect(seed({}, { boundaries: squares }))
    .rejects.toThrow('SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_ADMIN_NAME')
  await seed(owner, { boundaries: squares })
  await expect(seed({}, { boundaries: squares })).resolves.toBeUndefined()
})

test.each(['short1pwd', 'letters-only-here', '1234567890'])('refuses the weak owner password %s', async seedAdminPassword => {
  await expect(seed({ ...owner, seedAdminPassword }, { boundaries: squares })).rejects.toThrow('SEED_ADMIN_PASSWORD')
  expect(await User.countDocuments()).toBe(0)
})

test('the boundary file covers exactly the provinces on the public map', () => {
  const map = JSON.parse(readFileSync(new URL('../../../public-site/public/luzon-province-records.json', import.meta.url)))
  const codes = readBoundaries().features.map(feature => feature.properties.code)

  expect(codes.sort()).toEqual(map.provinces.map(province => province.id).sort())
})

test.each([
  ['Manila', [120.9842, 14.5995], 'PH-MNL'],
  ['Baguio', [120.596, 16.4023], 'PH-BEN'],
  ['Vigan', [120.3869, 17.5747], 'PH-ILS'],
  ['Legazpi', [123.7438, 13.1391], 'PH-ALB'],
  ['Puerto Princesa', [118.7353, 9.7392], 'PH-PLW'],
  ['El Nido on the waterfront', [119.3896, 11.1956], 'PH-PLW'],
  ['Legazpi port', [123.757, 13.145], 'PH-ALB'],
  ['Cebu City', [123.8854, 10.3157], undefined],
  ['Caticlan, across the sea', [121.954, 11.928], undefined],
])('places %s with the real boundaries', async (_city, coordinates, code) => {
  await seed(owner)
  expect((await Province.findByPoint(coordinates))?.code).toBe(code)
})
