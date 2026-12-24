// Made-up content for trying the screens by hand: every text says it is a sample, and none is real plant
// information. Local databases only. Run after the test accounts and the province seed.
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import sharp from 'sharp'
import { connectDb, disconnectDb, isLocalMongoUri } from '../config/db.js'
import { config } from '../config/index.js'
import { NameIssue, Notification, Plant, Record, Sighting, Source, User } from '../models/index.js'
import { submitRequest } from '../services/credential.service.js'
import { createMailer } from '../services/email.service.js'
import { saveImage } from '../services/media.service.js'
import { publishRelease } from '../services/release.service.js'

const SAMPLE = 'Sample text for local testing. Not real plant information.'
const DAY = 24 * 60 * 60_000

const picture = (label, colour) => sharp(Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="${colour}"/>`
  + `<text x="320" y="230" font-family="sans-serif" font-size="44" fill="#fff" text-anchor="middle">SAMPLE PHOTO</text>`
  + `<text x="320" y="290" font-family="sans-serif" font-size="32" fill="#fff" text-anchor="middle">${label}</text></svg>`,
)).png().toBuffer()

const point = (longitude, latitude) => ({ type: 'Point', coordinates: [longitude, latitude] })

async function makePlants(sources) {
  const [guide, note] = sources
  const links = sections => sections.map((section, index) => ({
    section, sourceId: index % 2 ? note._id : guide._id, locator: 'p. 1',
  }))
  const entry = (slug, tagalogName, englishName, scientificName, family, fields) => ({
    slug, tagalogName, englishName, scientificName, family,
    partsUsed: ['Leaf'], summary: SAMPLE, description: SAMPLE, habitat: SAMPLE, isToxic: false,
    reportedUses: SAMPLE, sourceLinks: links(['basic', 'overview', 'uses']), ...fields,
  })
  const waiting = { submittedAt: new Date(Date.now() - 2 * DAY), stageEnteredAt: new Date(Date.now() - DAY) }

  const plants = await Plant.create([
    entry('alibhon', 'Alibhon', 'Blumea', 'Blumea lacera', 'Asteraceae', { status: 'approved' }),
    entry('talumpunay', 'Talumpunay', 'Thorn apple', 'Datura metel', 'Solanaceae', {
      status: 'approved', isToxic: true, toxicParts: ['Leaf'],
      toxicWarningText: 'Sample warning: this plant is poisonous. Do not eat or apply it.',
      sourceLinks: links(['basic', 'overview', 'safety']),
    }),
    entry('yerba-buena', 'Yerba buena', 'Mint', 'Clinopodium douglasii', 'Lamiaceae', { status: 'approved' }),
    entry('tawa-tawa', 'Tawa-tawa', 'Asthma plant', 'Euphorbia hirta', 'Euphorbiaceae',
      { status: 'in_verifier_review', ...waiting }),
    entry('lagundi', 'Lagundi', 'Five-leaved chaste tree', 'Vitex negundo', 'Lamiaceae', {}),
    entry('sambong', 'Sambong', 'Ngai camphor', 'Blumea balsamifera', 'Asteraceae', {}),
  ])
  return Object.fromEntries(plants.map(plant => [plant.slug, plant]))
}

export async function seedSampleData({ nodeEnv, mongodbUri }) {
  if (nodeEnv === 'production') throw new Error('Refusing to add sample data: NODE_ENV is production.')
  if (!isLocalMongoUri(mongodbUri)) throw new Error('Refusing to add sample data: MONGODB_URI is not a local database.')
  if (await Plant.exists({ slug: 'alibhon' })) return false

  const account = name => User.findOne({ email: `${name}@geoflora.test` })
  const [admin, verifier] = await Promise.all([account('admin'), account('verifier')])
  if (!admin || !verifier) throw new Error('Add the test accounts first: npm run seed:test-accounts.')

  const sources = await Source.create([
    { title: 'Sample field guide (test data)', author: 'Sample Author', year: 2020, type: 'Book' },
    { title: 'Sample journal note (test data)', author: 'Sample Author', year: 2022, type: 'Journal article' },
  ])
  const plants = await makePlants(sources)

  const photo = await picture('Alibhon', '#3f7d4e')
  Object.assign(plants.alibhon, await saveImage(photo, { ownerType: 'plant', ownerId: plants.alibhon._id, uploadedBy: admin._id }))
  await plants.alibhon.save()

  const record = (plant, municipality, location, status, fields) => ({
    plantId: plants[plant]._id, municipality, location, status, sourceType: 'Manual', sourceId: sources[0]._id,
    sourceLabel: 'Sample field visit', observationYear: 2024, confidence: 'high',
    ...(status.startsWith('in_') && { submittedAt: new Date(Date.now() - DAY), stageEnteredAt: new Date(Date.now() - DAY) }),
    ...fields,
  })
  const published = await Record.create([
    record('alibhon', 'Samal', point(120.54, 14.77), 'approved'),
    record('alibhon', 'Los Baños', point(121.24, 14.17), 'approved', { observationYear: 2023 }),
    record('alibhon', 'La Trinidad', point(120.59, 16.45), 'approved'),
    record('talumpunay', 'Camiling', point(120.41, 15.69), 'approved'),
  ])

  await publishRelease({
    actor: admin,
    version: '1.0.0',
    changelog: 'Sample version for local testing.',
    items: [
      ...[plants.alibhon, plants.talumpunay].map(plant => ({ type: 'plant', id: String(plant._id) })),
      ...published.map(entry => ({ type: 'record', id: String(entry._id) })),
    ],
  })

  // Left waiting: one approved record to publish beside the approved plant, and one in each review.
  await Record.create([
    record('yerba-buena', 'Tanay', point(121.29, 14.5), 'approved'),
    record('lagundi', 'Orani', point(120.45, 14.72), 'in_admin_review'),
    record('lagundi', 'Balanga', point(120.54, 14.68), 'in_verifier_review', { confidence: 'medium' }),
  ])

  const sighting = async fields => {
    const owner = new mongoose.Types.ObjectId()
    const files = await saveImage(await picture(fields.submitterCode, '#6b7b3a'),
      { ownerType: 'sighting', ownerId: owner, uploadedBy: owner })
    await Sighting.create({
      userId: owner, dateSeen: new Date(Date.now() - 3 * DAY), reportedPlantName: 'Lagundi',
      namedPlace: 'Near the barangay hall', location: point(120.452, 14.721),
      submitterNote: 'Sample note: growing beside the road.', ...files, ...fields,
    })
  }
  await sighting({ submitterCode: 'User 0142' })
  await sighting({ submitterCode: 'User 0007', reportedPlantName: 'Unknown shrub', location: point(121.05, 14.6) })
  await sighting({ submitterCode: 'User 0031', matchedPlantId: plants.lagundi._id, status: 'in_verifier_review' })

  await NameIssue.create({ label: 'Lagundii', question: 'Is this a misspelling of Lagundi?', datasetRow: 12 })
  await Notification.create({
    type: 'review_waiting', recipientEmail: verifier.email, subject: 'Waiting for your review: Tawa-tawa',
    text: 'Sample email that failed to send.', status: 'failed', attempts: 1, lastError: 'Sample failure: no mail server',
  })
  const evidence = { buffer: await picture('Proof of licence', '#4a5d7a') }
  await submitRequest(verifier, { profession: 'Pharmacist', reason: 'Sample request.' }, evidence, createMailer(config))
  return true
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await connectDb(config.mongodbUri)
    console.log(await seedSampleData(config) ? 'Sample data added.' : 'Sample data is already there.')
  } catch (error) {
    console.error(`Sample data failed. ${error.message}`)
    process.exitCode = 1
  } finally {
    await disconnectDb()
  }
}
