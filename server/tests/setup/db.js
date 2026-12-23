import mongoose from 'mongoose'
import { connectDb, disconnectDb } from '../../config/db.js'
import '../../models/index.js'
import { testUri } from './testDb.js'

export { disconnectDb }

// An empty database with every collection and index in place.
export async function freshDb() {
  await connectDb(testUri)
  const models = Object.values(mongoose.models)
  await Promise.all(models.map(model => model.init()))
  await mongoose.connection.dropDatabase()
  for (const model of models) {
    await model.createCollection()
    await model.createIndexes()
  }
}

export const newId = () => new mongoose.Types.ObjectId()

const square = (west, south) => ({
  type: 'Polygon',
  coordinates: [[[west, south], [west + 1, south], [west + 1, south + 1], [west, south + 1], [west, south]]],
})

// Made-up squares, so model tests do not depend on the real boundary file.
export const testProvinces = [
  { code: 'PH-AAA', name: 'West Square', islandGroup: 'Luzon', boundary: square(120, 14) },
  { code: 'PH-BBB', name: 'East Square', islandGroup: 'Luzon', boundary: square(122, 14) },
  { code: 'PH-CCC', name: 'South Square', islandGroup: 'Visayas', boundary: square(123, 10) },
]
