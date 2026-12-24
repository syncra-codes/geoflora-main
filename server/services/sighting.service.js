// Crowd sightings as staff see them. The sender is only ever their code, never their account.
import { AppError } from '../middleware/error.middleware.js'
import { Plant, Province, Record, Sighting } from '../models/index.js'
import { audit, escapeRegex, findOr404, historyOf, invalid, mediaUrl } from './content.js'
import { labels } from './workflow.service.js'

export const NEARBY_METRES = 1000

// What has passed the Admin's triage: the Verifier sees nothing else.
const triaged = {
  $or: [
    { status: { $in: ['in_verifier_review', 'kept_unverified', 'approved'] } },
    { status: 'rejected', rejectedByRole: 'admin' },
  ],
}
const PLANT_NAMES = 'englishName tagalogName scientificName isToxic'
const PROVINCE_NAMES = 'code name'

const plantView = plant => plant && {
  id: String(plant._id),
  name: labels.plant(plant),
  scientificName: plant.scientificName,
  isToxic: plant.isToxic,
}

// sighting: populated with its matched plant and province.
const listRow = sighting => ({
  id: String(sighting._id),
  reportedPlantName: sighting.reportedPlantName,
  matchedPlant: plantView(sighting.matchedPlantId),
  province: sighting.provinceId && {
    id: String(sighting.provinceId._id), code: sighting.provinceId.code, name: sighting.provinceId.name,
  },
  status: sighting.status,
  // Only a sighting the Verifier approved is Tier 2.
  tier: sighting.status === 'approved' ? 2 : 1,
  dateSeen: sighting.dateSeen,
  submitter: sighting.submitterCode,
  createdAt: sighting.createdAt,
  thumbUrl: mediaUrl(sighting.thumbFileId),
})

const populated = query => query.populate('matchedPlantId', PLANT_NAMES).populate('provinceId', PROVINCE_NAMES)

export async function listSightings({ q, status, provinceId, page, limit }, { forVerifier = false } = {}) {
  const conditions = [
    ...(forVerifier ? [triaged] : []),
    ...(status ? [{ status }] : []),
    ...(provinceId ? [{ provinceId }] : []),
  ]
  if (q) {
    const text = new RegExp(escapeRegex(q), 'i')
    const plants = await Plant.find({ $or: [{ englishName: text }, { tagalogName: text }, { scientificName: text }] }, '_id')
    conditions.push({ $or: [{ reportedPlantName: text }, { matchedPlantId: { $in: plants.map(plant => plant._id) } }] })
  }
  const filter = conditions.length ? { $and: conditions } : {}
  const [sightings, total] = await Promise.all([
    populated(Sighting.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)),
    Sighting.countDocuments(filter),
  ])
  return { data: sightings.map(listRow), meta: { page, limit, total } }
}

// Records of the matched plant close by, which the new one might repeat.
async function nearbyRecords(sighting) {
  if (!sighting.matchedPlantId) return { count: 0 }
  const found = await Record.aggregate([{
    $geoNear: {
      near: { type: 'Point', coordinates: [...sighting.location.coordinates] },
      distanceField: 'metres',
      maxDistance: NEARBY_METRES,
      spherical: true,
      query: { plantId: sighting.matchedPlantId._id, removedAt: null },
    },
  }])
  return { count: found.length, ...(found.length && { nearestMetres: Math.round(found[0].metres) }) }
}

export async function getSighting(id, { forVerifier = false } = {}) {
  const sighting = await findOr404(Sighting, id, forVerifier ? triaged : {})
  // Counted before the sender's account id is left behind.
  const earlierSightings = await Sighting.countDocuments({ userId: sighting.userId, _id: { $lt: sighting._id } })
  await sighting.populate([
    { path: 'matchedPlantId', select: PLANT_NAMES }, { path: 'provinceId', select: PROVINCE_NAMES },
  ])
  const [nearby, history] = await Promise.all([nearbyRecords(sighting), historyOf('sighting', sighting._id)])
  return {
    ...listRow(sighting),
    location: { type: 'Point', coordinates: [...sighting.location.coordinates] },
    namedPlace: sighting.namedPlace,
    submitterNote: sighting.submitterNote,
    triageNote: sighting.triageNote,
    rejectionReason: sighting.rejectionReason,
    imageUrl: mediaUrl(sighting.imageFileId),
    earlierSightings,
    nearby,
    ...history,
  }
}

export async function matchSighting(actor, id, matchedPlantId) {
  const sighting = await findOr404(Sighting, id)
  if (!['submitted', 'returned'].includes(sighting.status)) {
    throw new AppError(409, 'INVALID_TRANSITION', 'The match can only change before the sighting is sent on.')
  }
  const plant = await Plant.findById(matchedPlantId)
  if (!plant) throw invalid('matchedPlantId', 'Choose a plant from the catalog.')

  sighting.$where = { status: sighting.status, updatedAt: sighting.updatedAt }
  sighting.matchedPlantId = plant._id
  await sighting.save()
  await audit(actor, 'match', 'sighting', sighting._id,
    `${labels.sighting(sighting)}: matched to ${labels.plant(plant)}`)
  return getSighting(id)
}

// Tier 2 sightings per plant and province.
async function verifiedCounts(match) {
  const rows = await Sighting.aggregate([
    { $match: { status: 'approved', ...match } },
    { $group: { _id: { plant: '$matchedPlantId', province: '$provinceId' }, total: { $sum: 1 } } },
  ])
  const [plants, provinces] = await Promise.all([
    Plant.find({ _id: { $in: rows.map(row => row._id.plant) } }, PLANT_NAMES),
    Province.find({ _id: { $in: rows.map(row => row._id.province) } }, PROVINCE_NAMES),
  ])
  const provinceName = new Map(provinces.map(province => [String(province._id), province.name]))
  const byName = (a, b) => a.localeCompare(b)

  return plants.map(plant => {
    const own = rows.filter(row => plant._id.equals(row._id.plant))
    return {
      plantId: String(plant._id),
      plantName: labels.plant(plant),
      total: own.reduce((sum, row) => sum + row.total, 0),
      provinces: own
        .map(row => ({ id: String(row._id.province), name: provinceName.get(String(row._id.province)), total: row.total }))
        .sort((a, b) => byName(a.name, b.name)),
    }
  }).sort((a, b) => byName(a.plantName, b.plantName))
}

export async function sightingCounts() {
  return { data: await verifiedCounts({}) }
}

export async function plantSightingCounts(plantId) {
  const plant = await findOr404(Plant, plantId)
  const [counted] = await verifiedCounts({ matchedPlantId: plant._id })
  if (counted) return counted
  return { plantId: String(plant._id), plantName: labels.plant(plant), total: 0, provinces: [] }
}
