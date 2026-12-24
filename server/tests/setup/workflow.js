// Made-up staff, plants, records and sightings for the workflow tests.
import { Plant, Province, Record, Sighting, Source } from '../../models/index.js'
import { createUser } from './auth.js'
import { freshDb, newId, testProvinces } from './db.js'

export const YES = [true, true, true, true]
export const REASON = 'The leaf photo does not show the veins.'
export const POINT = { type: 'Point', coordinates: [120.5, 14.5] }

let made = 0
const next = () => (made += 1)

export async function freshWorkflowDb() {
  await freshDb()
  await Province.insertMany(testProvinces)
}

export async function makeStaff() {
  return {
    admin: await createUser({ role: 'super_admin', displayName: 'Admin Person' }),
    verifier: await createUser({ role: 'admin', displayName: 'Verifier Person' }),
  }
}

export const makeSource = (fields = {}) => Source.create({ title: `Source ${next()}`, type: 'Book', ...fields })

// A catalog entry that passes every readiness check.
export async function makePlant(fields = {}) {
  const source = await makeSource()
  const n = next()
  return Plant.create({
    slug: `plant-${n}`,
    englishName: `Plant ${n}`,
    tagalogName: `Halaman ${n}`,
    scientificName: `Planta exempli ${n}`,
    partsUsed: ['Leaf'],
    summary: 'A short summary.',
    description: 'A description.',
    habitat: 'Open ground.',
    isToxic: false,
    sourceLinks: [{ section: 'basic', sourceId: source._id }, { section: 'overview', sourceId: source._id }],
    ...fields,
  })
}

export async function makeRecord(fields = {}) {
  return Record.create({
    plantId: fields.plantId ?? (await makePlant())._id,
    location: POINT,
    sourceLabel: 'Herbarium sheet',
    sourceType: 'Manual',
    observationYear: 2024,
    confidence: 'high',
    ...fields,
  })
}

export async function makeSighting(fields = {}) {
  // Naming matchedPlantId, even as undefined, makes no plant of its own.
  const matchedPlantId = 'matchedPlantId' in fields ? fields.matchedPlantId : (await makePlant())._id
  return Sighting.create({
    userId: newId(),
    submitterCode: 'User 0142',
    dateSeen: new Date('2026-12-01T02:00:00Z'),
    reportedPlantName: 'Halaman',
    matchedPlantId,
    location: POINT,
    imageFileId: newId(),
    thumbFileId: newId(),
    ...fields,
  })
}
