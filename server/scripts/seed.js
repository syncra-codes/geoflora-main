// Fills an empty database with the owner account and the Luzon provinces. Safe to run again.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { connectDb, disconnectDb } from '../config/db.js'
import { config, requireConfig } from '../config/index.js'
import { Province, User } from '../models/index.js'
import { PASSWORD_RULE, hashPassword, isStrongPassword } from '../services/passwords.js'

// Built by scripts/build-province-boundaries.js from Natural Earth (public domain).
const BOUNDARY_FILE = new URL('../data/luzon-provinces.geojson', import.meta.url)

export const readBoundaries = () => JSON.parse(readFileSync(BOUNDARY_FILE, 'utf8'))

async function seedOwner(settings) {
  if (await User.exists({ isOwner: true })) return
  requireConfig(settings, ['seedAdminEmail', 'seedAdminPassword', 'seedAdminName'])
  if (!isStrongPassword(settings.seedAdminPassword)) {
    throw new Error(`SEED_ADMIN_PASSWORD is too weak. ${PASSWORD_RULE}`)
  }
  await User.create({
    email: settings.seedAdminEmail,
    displayName: settings.seedAdminName,
    passwordHash: await hashPassword(settings.seedAdminPassword),
    role: 'super_admin',
    isOwner: true,
    status: 'active',
  })
}

async function seedProvinces({ features }) {
  for (const { properties, geometry } of features) {
    const { code, name, islandGroup, aliases = [] } = properties
    await Province.updateOne(
      { code },
      { $set: { name, islandGroup, aliases, boundary: geometry } },
      { upsert: true, runValidators: true }
    )
  }
}

export async function seed(settings = config, { boundaries = readBoundaries() } = {}) {
  // Indexes first, so the uniqueness rules apply to what is written below.
  await Promise.all(Object.values(mongoose.models).map(model => model.init()))
  await seedOwner(settings)
  await seedProvinces(boundaries)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    requireConfig(config, ['mongodbUri'])
    await connectDb(config.mongodbUri)
    await seed()
    console.log(`Seed done: the owner account and ${await Province.countDocuments()} provinces.`)
  } catch (error) {
    console.error(`Seed failed. ${error.message}`)
    process.exitCode = 1
  } finally {
    await disconnectDb()
  }
}
