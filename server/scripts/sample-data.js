// Local database seed data with real Philippine medicinal plant profiles and planting/care guides.
// Local databases only. Run after the test accounts and the province seed.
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
    section, sourceId: index % 2 ? note._id : guide._id, locator: 'Directory entry',
  }))
  const waiting = { submittedAt: new Date(Date.now() - 2 * DAY), stageEnteredAt: new Date(Date.now() - DAY) }

  const plants = await Plant.create([
    {
      slug: 'alibhon',
      tagalogName: 'Alibhon',
      englishName: 'Blumea',
      scientificName: 'Blumea lacera',
      family: 'Asteraceae',
      localNames: ['Alibhon', 'Buling'],
      summary: 'Aromatic annual herb common in open fields and roadsides across Luzon.',
      description: 'An erect, softly hairy herb with toothed aromatic leaves and small yellow flower heads.',
      habitat: 'Open grasslands, fallow fields, roadsides, and disturbed lowland areas.',
      season: 'Flowers year-round; most abundant after the rainy season.',
      partsUsed: ['Leaf', 'Root'],
      cultivation: {
        planting: 'Sow ripe seeds directly on loose, sunlit soil or transplant healthy seedlings 25–30 cm apart.',
        light: 'Full sun to light partial shade.',
        water: 'Water lightly to keep young seedlings moist; mature plants tolerate brief dry spells.',
        soil: 'Well-drained loamy or sandy soil with moderate organic matter.',
        maintenance: 'Weed around young plants and pinch spent flower heads to encourage leafy growth.',
        pests: 'Generally hardy; watch for aphids or leaf miners during humid months.',
        harvest: 'Harvest fresh mature leaves in the morning before peak midday heat.',
      },
      reportedUses: 'Traditionally used in rural communities for minor cough, abdominal discomfort, and topical washes.',
      preparationNotes: 'For educational reference only: commonly prepared as a mild leaf decoction or external wash.',
      isToxic: false,
      cautions: 'Consult a qualified healthcare professional before internal medicinal use.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
    {
      slug: 'talumpunay',
      tagalogName: 'Talumpunay',
      englishName: 'Thorn apple',
      scientificName: 'Datura metel',
      family: 'Solanaceae',
      localNames: ['Talumpunay', 'Katsibong'],
      summary: 'Toxic shrubby herb with large trumpet-shaped flowers and spiny seed capsules.',
      description: 'Coarse branching herb bearing ovate dark green leaves, large white-to-purple trumpet blooms, and prickly rounded fruits.',
      habitat: 'Waste places, roadsides, riverbanks, and sunny lowland clearings.',
      season: 'Year-round in warm tropical climates.',
      partsUsed: ['Leaf', 'Flower'],
      cultivation: {
        planting: 'Grow only for botanical study in clearly labeled areas away from children and pets. Start seeds in warm, well-drained soil.',
        light: 'Full sun.',
        water: 'Moderate watering; allow the top layer of soil to dry between waterings.',
        soil: 'Well-drained sandy or loamy soil.',
        maintenance: 'Wear gloves when pruning or handling stems, leaves, and seed pods; wash hands thoroughly afterward.',
        pests: 'Occasional beetles, caterpillars, and spider mites.',
        harvest: 'Do not harvest for home consumption or self-medication.',
      },
      reportedUses: 'Documented in ethnobotanical literature, though all parts contain potent tropane alkaloids.',
      isToxic: true,
      toxicParts: ['Leaf', 'Stem', 'Flower', 'Fruit', 'Seed', 'Root'],
      toxicWarningText: 'All parts of Talumpunay are severely poisonous and can cause delirium, rapid heartbeat, seizures, or death if ingested.',
      cautions: 'Never ingest or apply without strict medical supervision. Keep away from children and animals.',
      sourceLinks: links(['basic', 'overview', 'care', 'safety']),
      status: 'approved',
    },
    {
      slug: 'yerba-buena',
      tagalogName: 'Yerba buena',
      englishName: 'Mint',
      scientificName: 'Clinopodium douglasii',
      family: 'Lamiaceae',
      localNames: ['Yerba buena', 'Herba buena'],
      summary: 'Creeping aromatic mint traditionally used in the Philippines for body aches and discomfort.',
      description: 'Low-growing perennial herb with small rounded, aromatic leaves on slender square stems.',
      habitat: 'Cool gardens, partially shaded yards, and moist well-drained soil.',
      season: 'Year-round; thrives best in cooler months.',
      partsUsed: ['Leaf'],
      cultivation: {
        planting: 'Plant 8–10 cm stem cuttings with 2–3 nodes in moist potting mix or garden beds, spaced 20 cm apart.',
        light: 'Partial shade to morning sun.',
        water: 'Keep soil evenly moist but never waterlogged.',
        soil: 'Rich, loose, well-drained loam enriched with compost.',
        maintenance: 'Trim stem tips regularly to keep growth bushy and prevent leggy stems; repot container plants yearly.',
        pests: 'Check undersides of leaves for aphids, whiteflies, and fungal rust in crowded pots.',
        harvest: 'Snip upper leafy stems frequently before flowering for the strongest aroma.',
      },
      reportedUses: 'Included in the DOH-PITAHC list; traditionally used for mild headaches, muscle aches, and toothache.',
      preparationNotes: 'For educational reference only: traditionally steeped as a warm leaf infusion (not boiled vigorously).',
      isToxic: false,
      cautions: 'Use in moderation and consult a physician if symptoms persist.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
    {
      slug: 'tawa-tawa',
      tagalogName: 'Tawa-tawa',
      englishName: 'Asthma plant',
      scientificName: 'Euphorbia hirta',
      family: 'Euphorbiaceae',
      localNames: ['Tawa-tawa', 'Gatas-gatas'],
      summary: 'Low branching herb with milky sap common along walkways and open gardens.',
      description: 'Small hairy annual herb with opposite toothed leaves tinged reddish and tiny clustered flowers.',
      habitat: 'Roadsides, cracks in pavement, garden beds, and sunny open fields.',
      season: 'Year-round.',
      partsUsed: ['Whole plant', 'Leaf'],
      cultivation: {
        planting: 'Scatter mature seeds lightly over the surface of moist, sunny soil and press gently without burying deeply.',
        light: 'Full sun.',
        water: 'Water lightly to establish seedlings; very drought-tolerant once rooted.',
        soil: 'Well-drained soil ranging from sandy to loamy.',
        maintenance: 'Control spread by trimming seed heads if growing in containers; avoid overwatering to prevent root rot.',
        pests: 'Rarely troubled by pests; watch for fungal mildew in poorly ventilated areas.',
        harvest: 'Uproot or clip clean aerial stems away from roadside pollution; rinse thoroughly.',
      },
      reportedUses: 'Traditionally noted in local communities for fever support and respiratory discomfort.',
      preparationNotes: 'For educational reference only: traditionally boiled gently as a decoction.',
      isToxic: false,
      cautions: 'Milky sap may irritate sensitive skin or eyes. Seek medical care for dengue or high fever.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'in_verifier_review',
      ...waiting,
    },
    {
      slug: 'lagundi',
      tagalogName: 'Lagundi',
      englishName: 'Five-leaved chaste tree',
      scientificName: 'Vitex negundo',
      family: 'Lamiaceae',
      localNames: ['Lagundi', 'Dangla'],
      summary: 'DOH-recognized shrub with five-leaflet aromatic foliage widely used for cough.',
      description: 'Erect woody shrub with palmately compound leaves (usually 5 pointed leaflets) and clusters of small lilac flowers.',
      habitat: 'Lowland thickets, backyard gardens, riverbanks, and roadsides.',
      season: 'Year-round; blooms heavily in dry to early wet seasons.',
      partsUsed: ['Leaf'],
      cultivation: {
        planting: 'Propagate from mature hardwood or semi-hardwood stem cuttings (15–20 cm) inserted in moist sandy soil.',
        light: 'Full sun.',
        water: 'Water regularly during the first 2 months; once established, water deeply once or twice a week during dry weather.',
        soil: 'Well-drained sandy loam to clay loam.',
        maintenance: 'Prune back overgrown branches after flowering to keep shrub compact (1.5–2 m) and stimulate fresh shoots.',
        pests: 'Inspect for caterpillars, scale insects, and leaf-eating beetles.',
        harvest: 'Harvest mature, healthy green leaves in the morning and air-dry in a shaded, well-ventilated area.',
      },
      reportedUses: 'Clinically studied and listed by DOH-PITAHC for cough and mild asthma relief.',
      preparationNotes: 'For educational reference only: traditionally boiled as a leaf decoction.',
      isToxic: false,
      cautions: 'Consult a healthcare professional for persistent cough, fever, or pediatric dosing.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
    },
    {
      slug: 'sambong',
      tagalogName: 'Sambong',
      englishName: 'Ngai camphor',
      scientificName: 'Blumea balsamifera',
      family: 'Asteraceae',
      localNames: ['Sambong', 'Subsub'],
      summary: 'Tall camphor-scented shrub recognized by DOH-PITAHC for its diuretic uses.',
      description: 'Coarse woody shrub reaching 1–3 m tall with large velvety, strongly camphor-scented leaves.',
      habitat: 'Open grasslands, hillsides, forest edges, and backyard gardens.',
      season: 'Year-round.',
      partsUsed: ['Leaf'],
      cultivation: {
        planting: 'Start from root suckers, division, or seeds placed in warm, sunny, well-drained beds spaced 1 m apart.',
        light: 'Full sun.',
        water: 'Keep moist while establishing; water deeply once or twice weekly during prolonged dry spells.',
        soil: 'Well-drained, fertile loamy soil with added compost.',
        maintenance: 'Mulch around the base to retain moisture, cut back old woody stems annually, and keep clear of dense weeds.',
        pests: 'Watch for aphids, mealybugs, and leaf spot during rainy periods.',
        harvest: 'Pick mature lower leaves without stripping the whole plant; dry cleanly out of direct sunlight.',
      },
      reportedUses: 'Listed by DOH-PITAHC as a traditional diuretic and supportive herb for urolithiasis.',
      preparationNotes: 'For educational reference only: traditionally prepared as a clean leaf decoction.',
      isToxic: false,
      cautions: 'Consult a physician before use, especially if taking blood pressure or kidney medication.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
    },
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
    {
      title: 'PITAHC Philippine Medicinal Plants Directory',
      author: 'Department of Health — PITAHC',
      year: 2023,
      type: 'Book',
      urlOrRef: 'https://pitahc.gov.ph/herbs-directory/',
    },
    {
      title: 'Philippine Medicinal Plants — StuartXchange',
      author: 'Godofredo U. Stuart Jr., M.D.',
      year: 2024,
      type: 'Other',
      urlOrRef: 'https://www.stuartxchange.org/',
    },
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
    changelog: 'Initial local release with real plant profiles and planting/care guides.',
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
