// Drops the local database so it can be seeded again.
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { connectDb, disconnectDb, isLocalMongoUri } from '../config/db.js'
import { config } from '../config/index.js'

export function assertResettable({ nodeEnv, mongodbUri }) {
  if (nodeEnv === 'production') throw new Error('Refusing to reset: NODE_ENV is production.')
  if (!isLocalMongoUri(mongodbUri)) throw new Error('Refusing to reset: MONGODB_URI is not a local database.')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    assertResettable(config)
    await connectDb(config.mongodbUri)
    const { name } = mongoose.connection
    await mongoose.connection.dropDatabase()
    console.log(`Dropped local database "${name}".`)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  } finally {
    await disconnectDb()
  }
}
