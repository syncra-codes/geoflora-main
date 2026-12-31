// Local database seed data with the 10 official DOH-PITAHC medicinal plants and planting/care guides.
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
import { catalogReadiness } from '../services/readiness.js'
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

  const plants = await Plant.create([
    {
      slug: 'akapulko',
      tagalogName: 'Akapulko',
      englishName: 'Ringworm bush',
      scientificName: 'Senna alata',
      scientificSynonyms: ['Cassia alata'],
      family: 'Fabaceae',
      localNames: ['Akapulko', 'Bayabas-bayabasan', 'Katsubong'],
      summary: 'Coarse flowering shrub with bright yellow candle-like spikes traditionally used as a topical antifungal.',
      description: 'An erect tropical shrub growing 1.5–3 m tall with large compound leaves that fold at night and striking upright racemes of yellow flowers.',
      habitat: 'Open fields, roadsides, riverbanks, and backyard gardens in lowland tropical areas.',
      season: 'Flowers year-round, peaking from October to January.',
      partsUsed: ['Leaf'],
      cultivation: {
        planting: 'Sow scarified seeds or plant mature woody stem cuttings directly in sunny, well-drained soil spaced 1.5–2 m apart.',
        light: 'Full sun.',
        water: 'Water regularly while establishing; tolerates moderate dry periods once established.',
        soil: 'Well-drained loamy or sandy soil enriched with compost.',
        maintenance: 'Prune back after heavy flowering to control height and encourage fresh, healthy leaf growth.',
        pests: 'Watch for caterpillars, leaf-eating beetles, and occasional scale insects.',
        harvest: 'Pick mature, unblemished green leaves in the morning for fresh topical preparation.',
      },
      reportedUses: 'DOH-PITAHC endorsed antifungal used externally for ringworm (buni), tinea flava (an-an), athlete’s foot, and scabies.',
      preparationNotes: 'For educational reference only: external use only; fresh leaves are traditionally pounded to extract juice or applied as a poultice.',
      isToxic: false,
      cautions: 'For external use only. May cause skin irritation or contact dermatitis in sensitive individuals; stop use if rash worsens.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
    {
      slug: 'ampalaya',
      tagalogName: 'Ampalaya',
      englishName: 'Bitter gourd',
      scientificName: 'Momordica charantia',
      family: 'Cucurbitaceae',
      localNames: ['Ampalaya', 'Amargoso', 'Paria'],
      summary: 'Climbing vine with warty bitter fruits and lobed leaves studied as an adjunct for blood sugar support.',
      description: 'Annual herbaceous vine bearing deeply lobed dark green leaves, small yellow solitary flowers, and oblong ridged green fruits.',
      habitat: 'Backyard gardens, farms, trellises, and sunny lowland plots across the Philippines.',
      season: 'Grows year-round; thrives best in warm dry to early rainy seasons.',
      partsUsed: ['Leaf', 'Fruit'],
      cultivation: {
        planting: 'Soak seeds overnight and sow 2 cm deep beside a sturdy trellis, spacing vines 60–90 cm apart.',
        light: 'Full sun.',
        water: 'Keep soil evenly moist, watering at the base to avoid wetting foliage excessively.',
        soil: 'Fertile, loose, well-drained sandy loam rich in organic matter.',
        maintenance: 'Guide young tendrils up the trellis, mulch the base, and pinch lower lateral shoots to improve airflow.',
        pests: 'Commonly affected by fruit flies, aphids, and powdery mildew; bag young fruits to protect them.',
        harvest: 'Harvest young leaves and tender green fruits 10–14 days after flowering before yellowing.',
      },
      reportedUses: 'DOH-PITAHC endorsed adjunct for managing non-insulin-dependent diabetes mellitus by helping lower blood sugar levels.',
      preparationNotes: 'For educational reference only: young leaves are traditionally steamed or prepared as a mild decoction alongside a balanced diet.',
      isToxic: false,
      cautions: 'May cause hypoglycemia if combined with anti-diabetic medication, or stomach upset in excess. Avoid large amounts during pregnancy.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
    {
      slug: 'bawang',
      tagalogName: 'Bawang',
      englishName: 'Garlic',
      scientificName: 'Allium sativum',
      family: 'Amaryllidaceae',
      localNames: ['Bawang', 'Ahos', 'Lasona'],
      summary: 'Pungent bulbous herb widely cultivated for culinary use and studied for cholesterol and blood pressure support.',
      description: 'Perennial herb grown as an annual with long flat grass-like leaves and an underground segmented bulb composed of aromatic cloves.',
      habitat: 'Cooler upland and lowland farms in well-drained sunny beds.',
      season: 'Typically planted during the cool dry season (October to December) and harvested after 4 months.',
      partsUsed: ['Root', 'Whole plant'],
      cultivation: {
        planting: 'Separate healthy bulbs into individual cloves and plant pointed end up 3–5 cm deep, spaced 10–15 cm apart.',
        light: 'Full sun.',
        water: 'Water lightly and consistently during vegetative growth; stop watering 2–3 weeks before harvest.',
        soil: 'Loose, fertile, well-drained sandy loam with neutral to slightly acidic pH.',
        maintenance: 'Keep beds strictly weed-free and apply light organic mulch to retain moisture and protect shallow roots.',
        pests: 'Watch for thrips, mites, and fungal bulb rot in overly wet soils.',
        harvest: 'Harvest mature bulbs once lower leaves turn yellow and dry; cure in a shaded, airy spot.',
      },
      reportedUses: 'DOH-PITAHC endorsed herb used to help lower blood cholesterol (hyperlipidemia) and support mild hypertension management.',
      preparationNotes: 'For educational reference only: cloves are traditionally crushed, roasted, sautéed, or soaked in warm water and taken after meals.',
      isToxic: false,
      cautions: 'May cause heartburn, gas, or stomach irritation on an empty stomach. Use caution with blood-thinning medications or before surgery.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
    {
      slug: 'bayabas',
      tagalogName: 'Bayabas',
      englishName: 'Guava',
      scientificName: 'Psidium guajava',
      family: 'Myrtaceae',
      localNames: ['Bayabas', 'Guyabas', 'Biabas'],
      summary: 'Hardy tropical fruit tree whose aromatic leaves are endorsed as an antiseptic wash and oral rinse.',
      description: 'Small branching tree with smooth peeling brownish bark, opposite oblong veined leaves, white flowers, and edible seeded fruits.',
      habitat: 'Home yards, orchards, hillsides, and open lowland areas nationwide.',
      season: 'Flowers and fruits nearly year-round in warm climates.',
      partsUsed: ['Leaf', 'Bark', 'Fruit'],
      cultivation: {
        planting: 'Plant healthy grafted seedlings, air-layered saplings, or seeds in sunny holes enriched with compost, spaced 3–5 m apart.',
        light: 'Full sun.',
        water: 'Water regularly during establishment and dry spells; avoid prolonged waterlogging around roots.',
        soil: 'Adaptable to most well-drained soils, preferring fertile loamy soil.',
        maintenance: 'Prune dead or crossing branches to maintain an open canopy and encourage new fruiting and leafy shoots.',
        pests: 'Inspect for fruit flies, aphids, mealybugs, and scale insects.',
        harvest: 'Pick clean, mature green leaves as needed for decoctions and wash thoroughly before use.',
      },
      reportedUses: 'DOH-PITAHC endorsed antiseptic wash for minor wounds and mouthwash or gargle for toothaches, gum inflammation, and mouth sores.',
      preparationNotes: 'For educational reference only: clean leaves are traditionally boiled gently for 15 minutes, strained, and cooled before washing or gargling.',
      isToxic: false,
      cautions: 'Ensure thorough washing and clean water to avoid contaminating wounds. Concentrated oral decoctions may cause constipation.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
    {
      slug: 'lagundi',
      tagalogName: 'Lagundi',
      englishName: 'Five-leaved chaste tree',
      scientificName: 'Vitex negundo',
      family: 'Lamiaceae',
      localNames: ['Lagundi', 'Dangla', 'Kamalan'],
      summary: 'DOH-recognized shrub with five-leaflet aromatic foliage widely used for cough, asthma, and fever relief.',
      description: 'Erect woody shrub with palmately compound leaves (typically 5 pointed leaflets) and clusters of small lilac-to-blue flowers.',
      habitat: 'Lowland thickets, backyard gardens, riverbanks, and roadsides.',
      season: 'Year-round; blooms heavily in dry to early wet seasons.',
      partsUsed: ['Leaf', 'Flower'],
      cultivation: {
        planting: 'Propagate from mature hardwood or semi-hardwood stem cuttings (15–20 cm) inserted in moist sandy soil.',
        light: 'Full sun.',
        water: 'Water regularly during the first 2 months; once established, water deeply once or twice weekly in dry weather.',
        soil: 'Well-drained sandy loam to clay loam.',
        maintenance: 'Prune overgrown branches after flowering to keep shrub compact (1.5–2 m) and stimulate fresh shoots.',
        pests: 'Inspect for caterpillars, scale insects, and leaf-eating beetles.',
        harvest: 'Harvest mature, healthy green leaves in the morning and air-dry in a shaded, well-ventilated area.',
      },
      reportedUses: 'Clinically studied and endorsed by DOH-PITAHC for relief of cough, asthma, chronic bronchitis, and fever.',
      preparationNotes: 'For educational reference only: traditionally boiled as a clean leaf decoction and taken warm.',
      isToxic: false,
      cautions: 'Consult a healthcare professional for persistent cough, high fever, breathing difficulty, or pediatric dosing.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
    {
      slug: 'niyog-niyogan',
      tagalogName: 'Niyog-niyogan',
      englishName: 'Rangoon creeper',
      scientificName: 'Quisqualis indica',
      scientificSynonyms: ['Combretum indicum'],
      family: 'Combretaceae',
      localNames: ['Niyog-niyogan', 'Tartaraok', 'Pinones'],
      summary: 'Woody climbing vine with fragrant color-changing flowers whose dried mature seeds expel intestinal worms.',
      description: 'Vigorous tropical vine bearing opposite oval leaves, pendant flower clusters shifting from white to pink and red, and five-angled dry fruits.',
      habitat: 'Fences, trellises, thickets, and sunny lowland gardens.',
      season: 'Blooms heavily from March to October.',
      partsUsed: ['Seed'],
      cultivation: {
        planting: 'Propagate from mature stem cuttings or root suckers along a strong fence or pergola with room to climb.',
        light: 'Full sun.',
        water: 'Water deeply once or twice a week when young; moderately drought-tolerant once established.',
        soil: 'Well-drained fertile soil with moderate organic matter.',
        maintenance: 'Train main vines onto supports and prune back vigorous shoots after blooming to keep growth manageable.',
        pests: 'Generally hardy; watch for occasional caterpillars and aphids on tender tips.',
        harvest: 'Collect only fully mature, dry fruits to extract the kernel seeds cleanly.',
      },
      reportedUses: 'DOH-PITAHC endorsed anthelmintic used to help expel intestinal roundworms (Ascaris).',
      preparationNotes: 'For educational reference only: only dried mature seed kernels are traditionally used under strict age-based dosage guidelines.',
      isToxic: false,
      cautions: 'Strict dosage required; overuse may cause hiccups, nausea, vomiting, or abdominal pain. Not recommended for children under 4 without medical advice.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
    {
      slug: 'sambong',
      tagalogName: 'Sambong',
      englishName: 'Ngai camphor',
      scientificName: 'Blumea balsamifera',
      family: 'Asteraceae',
      localNames: ['Sambong', 'Subsub', 'Lakad-bulan'],
      summary: 'Tall camphor-scented shrub recognized by DOH-PITAHC as a diuretic and aid against urinary stones.',
      description: 'Coarse woody shrub reaching 1–3 m tall with large velvety, strongly camphor-scented leaves and clustered yellow flower heads.',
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
      reportedUses: 'DOH-PITAHC endorsed diuretic and anti-urolithiasis herb used to help manage kidney stones and edema.',
      preparationNotes: 'For educational reference only: traditionally prepared as a clean leaf decoction.',
      isToxic: false,
      cautions: 'Consult a physician before use, especially if taking blood pressure, diuretic, or kidney medications.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
    {
      slug: 'tsaang-gubat',
      tagalogName: 'Tsaang Gubat',
      englishName: 'Wild tea',
      scientificName: 'Carmona retusa',
      scientificSynonyms: ['Ehretia microphylla'],
      family: 'Boraginaceae',
      localNames: ['Tsaang gubat', 'Alangitngit', 'Putputai'],
      summary: 'Dense small-leafed shrub used as an herbal tea for stomachaches, diarrhea, and fluoride-rich oral care.',
      description: 'Compact woody shrub with glossy dark green clustered leaves, tiny white star-like flowers, and small round orange-red berries.',
      habitat: 'Coastal thickets, forest edges, hedges, and sunny home gardens.',
      season: 'Year-round.',
      partsUsed: ['Leaf'],
      cultivation: {
        planting: 'Propagate via semi-hardwood stem cuttings or rooted seedlings spaced 60–100 cm apart for hedges or garden beds.',
        light: 'Full sun to light partial shade.',
        water: 'Moderate watering; allow top soil to dry slightly between waterings once established.',
        soil: 'Well-drained sandy loam or garden soil enriched with compost.',
        maintenance: 'Trim lightly every few months to encourage dense branching and fresh tender leaf flushes.',
        pests: 'Watch for scale insects, aphids, and mealybugs on stems and leaf undersides.',
        harvest: 'Snip clean mature leafy sprigs in the morning; wash and dry away from direct harsh sunlight.',
      },
      reportedUses: 'DOH-PITAHC endorsed herb for stomachaches, abdominal colic, diarrhea, and as a mouth gargle to help prevent tooth decay.',
      preparationNotes: 'For educational reference only: clean leaves are traditionally steeped or gently boiled into a light herbal tea.',
      isToxic: false,
      cautions: 'Verify plant identity carefully before use. Seek medical attention for severe dehydration, bloody diarrhea, or persistent abdominal pain.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
    {
      slug: 'ulasimang-bato',
      tagalogName: 'Ulasimang Bato',
      englishName: 'Silver bush',
      scientificName: 'Peperomia pellucida',
      family: 'Piperaceae',
      localNames: ['Ulasimang bato', 'Pansit-pansitan', 'Sinaw-sinaw'],
      summary: 'Succulent translucent herb common in damp shaded yards, endorsed to help lower uric acid in gout.',
      description: 'Small fleshy annual herb with shiny heart-shaped leaves, delicate watery stems, and slender green flower spikes.',
      habitat: 'Shaded damp walls, potted plants, rocky crevices, and moist garden corners.',
      season: 'Most abundant during the rainy season; grows year-round in shaded moist soil.',
      partsUsed: ['Whole plant', 'Leaf', 'Stem'],
      cultivation: {
        planting: 'Scatter mature seeds lightly over damp, shaded potting soil without burying deeply, or transplant young clumps.',
        light: 'Partial to full shade (avoid harsh afternoon sun).',
        water: 'Keep soil consistently moist but well-drained to prevent stem collapse.',
        soil: 'Loose, humus-rich, moist well-drained soil.',
        maintenance: 'Harvest regularly to keep clumps fresh and allow some spikes to drop seed for continuous regrowth.',
        pests: 'Occasionally affected by snails, slugs, and fungal rot in stagnant water.',
        harvest: 'Clip clean aerial stems and leaves away from polluted areas and rinse gently before use.',
      },
      reportedUses: 'DOH-PITAHC endorsed herb used to lower serum uric acid levels and help relieve symptoms of arthritis and gout.',
      preparationNotes: 'For educational reference only: traditionally rinsed cleanly and served fresh as a salad or steeped as a light decoction.',
      isToxic: false,
      cautions: 'Monitor uric acid levels with a doctor when managing gout. Stop use if mild allergic skin reactions occur.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
    {
      slug: 'yerba-buena',
      tagalogName: 'Yerba Buena',
      englishName: 'Philippine mint',
      scientificName: 'Clinopodium douglasii',
      scientificSynonyms: ['Mentha × cordifolia'],
      family: 'Lamiaceae',
      localNames: ['Yerba buena', 'Herba buena', 'Malipukon'],
      summary: 'Creeping aromatic mint traditionally used as an analgesic for body aches, headaches, and toothaches.',
      description: 'Low-growing perennial herb with small rounded, strongly aromatic leaves on slender square stems.',
      habitat: 'Cool gardens, partially shaded yards, and moist well-drained containers.',
      season: 'Year-round; thrives best in cooler months.',
      partsUsed: ['Leaf', 'Stem'],
      cultivation: {
        planting: 'Plant 8–10 cm stem cuttings with 2–3 nodes in moist potting mix or garden beds, spaced 20 cm apart.',
        light: 'Partial shade to morning sun.',
        water: 'Keep soil evenly moist but never waterlogged.',
        soil: 'Rich, loose, well-drained loam enriched with compost.',
        maintenance: 'Trim stem tips regularly to keep growth bushy and prevent leggy stems; repot container plants yearly.',
        pests: 'Check undersides of leaves for aphids, whiteflies, and fungal rust in crowded pots.',
        harvest: 'Snip upper leafy stems frequently before flowering for the strongest aroma.',
      },
      reportedUses: 'DOH-PITAHC endorsed analgesic used for mild headaches, body aches, toothaches, insect bites, and rheumatism.',
      preparationNotes: 'For educational reference only: leaves are traditionally steeped in hot water as an aromatic infusion.',
      isToxic: false,
      cautions: 'Use in moderation and consult a physician if pain persists or worsens.',
      sourceLinks: links(['basic', 'overview', 'care', 'uses']),
      status: 'approved',
    },
  ].map(entry => ({ ...entry, completeness: catalogReadiness(entry, sources).completeness })))
  return Object.fromEntries(plants.map(plant => [plant.slug, plant]))
}

export async function seedSampleData({ nodeEnv, mongodbUri }) {
  if (nodeEnv === 'production') throw new Error('Refusing to add sample data: NODE_ENV is production.')
  if (!isLocalMongoUri(mongodbUri)) throw new Error('Refusing to add sample data: MONGODB_URI is not a local database.')
  if (await Plant.exists({ slug: 'akapulko' })) return false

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

  const photo = await picture('Akapulko', '#3f7d4e')
  Object.assign(plants.akapulko, await saveImage(photo, { ownerType: 'plant', ownerId: plants.akapulko._id, uploadedBy: admin._id }))
  await plants.akapulko.save()

  const record = (plant, municipality, location, status, fields) => ({
    plantId: plants[plant]._id, municipality, location, status, sourceType: 'Manual', sourceId: sources[0]._id,
    sourceLabel: 'Sample field visit', observationYear: 2024, confidence: 'high', verificationFlag: 'unverified',
    ...(status.startsWith('in_') && { submittedAt: new Date(Date.now() - DAY), stageEnteredAt: new Date(Date.now() - DAY) }),
    ...fields,
  })
  const published = await Record.create([
    record('akapulko', 'Samal', point(120.54, 14.77), 'approved'),
    record('ampalaya', 'Los Baños', point(121.24, 14.17), 'approved', { observationYear: 2023 }),
    record('bawang', 'La Trinidad', point(120.59, 16.45), 'approved'),
    record('bayabas', 'Camiling', point(120.41, 15.69), 'approved'),
    record('lagundi', 'Tanay', point(121.29, 14.5), 'approved'),
    record('niyog-niyogan', 'Orani', point(120.45, 14.72), 'approved'),
    record('sambong', 'Balanga', point(120.54, 14.68), 'approved'),
    record('tsaang-gubat', 'Tagaytay', point(120.96, 14.11), 'approved'),
    record('ulasimang-bato', 'San Fernando', point(120.69, 15.03), 'approved'),
    record('yerba-buena', 'Lucena', point(121.62, 13.94), 'approved'),
  ])

  await publishRelease({
    actor: admin,
    version: '1.0.0',
    changelog: 'Initial local release with the 10 DOH-PITAHC medicinal plants, care guides, and unverified distribution records.',
    items: [
      ...Object.values(plants).map(plant => ({ type: 'plant', id: String(plant._id) })),
      ...published.map(entry => ({ type: 'record', id: String(entry._id) })),
    ],
  })

  // Left waiting: one approved record ready to publish, and one in each review queue. All remain unverified.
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
    type: 'review_waiting', recipientEmail: verifier.email, subject: 'Waiting for your review: Lagundi (Balanga)',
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
