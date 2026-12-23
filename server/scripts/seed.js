// Fills the local database. Every step must be safe to run again.
import { fileURLToPath } from 'node:url'
import { connectDb, disconnectDb } from '../config/db.js'
import { config, requireConfig } from '../config/index.js'

// BE-02 adds the steps, once the models exist.
const steps = []

export async function seed() {
  for (const step of steps) await step()
  console.log(steps.length ? `Seeded ${steps.length} steps.` : 'Connected. There is no seed data yet; BE-02 adds it.')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    requireConfig(config, ['mongodbUri'])
    await connectDb(config.mongodbUri)
    await seed()
  } catch (error) {
    console.error(`Seed failed. ${error.message}`)
    process.exitCode = 1
  } finally {
    await disconnectDb()
  }
}
