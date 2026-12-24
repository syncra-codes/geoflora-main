// What waits for each reviewer, and records that may repeat one another. Only items between draft
// and published are listed, few enough to sort and search here rather than in the database.
import { Plant, Record, Sighting } from '../models/index.js'
import { findOr404 } from './content.js'
import { NEARBY_METRES } from './sighting.service.js'
import { labels } from './workflow.service.js'

const PLANT_NAMES = 'englishName tagalogName scientificName isToxic'
const ADMIN_STAGES = ['in_admin_review', 'changes_requested', 'in_verifier_review', 'approved']

const placeOf = record => [record.municipality, record.provinceId?.name].filter(Boolean).join(', ')

const row = (type, item, fields) => ({
  type,
  id: String(item._id),
  stage: item.status,
  returnedByRole: item.returnedByRole,
  submittedAt: item.submittedAt,
  since: item.stageEnteredAt ?? item.updatedAt,
  ...fields,
})

async function plantRows(filter) {
  const plants = await Plant.find(filter)
  return plants.map(plant => row('plant', plant,
    { name: labels.plant(plant), scientificName: plant.scientificName, toxic: Boolean(plant.isToxic) }))
}

async function recordRows(filter) {
  const records = await Record.find({ ...filter, removedAt: null })
    .populate('plantId', PLANT_NAMES).populate('provinceId', 'name')
  return records.map(record => row('record', record, {
    name: record.plantId && labels.plant(record.plantId),
    scientificName: record.plantId?.scientificName,
    toxic: Boolean(record.plantId?.isToxic),
    place: placeOf(record),
    sourceType: record.sourceType,
  }))
}

async function sightingRows(filter) {
  const sightings = await Sighting.find(filter).populate('matchedPlantId', PLANT_NAMES).populate('provinceId', 'name')
  return sightings.map(sighting => row('sighting', sighting, {
    name: sighting.reportedPlantName,
    scientificName: sighting.matchedPlantId?.scientificName,
    toxic: Boolean(sighting.matchedPlantId?.isToxic),
    place: placeOf(sighting),
  }))
}

const when = item => new Date(item.submittedAt ?? item.since).getTime()
const ORDERS = {
  oldest: (a, b) => when(a) - when(b),
  newest: (a, b) => when(b) - when(a),
  plant: (a, b) => String(a.name).localeCompare(String(b.name)) || when(a) - when(b),
}

function pageOf(rows, { q, toxic, sourceType, sort, page, limit }) {
  const text = q?.toLowerCase()
  const matching = rows.filter(item =>
    (!text || [item.name, item.scientificName, item.place].some(value => value?.toLowerCase().includes(text))) &&
    (toxic === undefined || item.toxic === toxic) &&
    (!sourceType || item.sourceType === sourceType)).sort(ORDERS[sort])
  return { data: matching.slice((page - 1) * limit, page * limit), meta: { page, limit, total: matching.length } }
}

export async function adminQueue({ view, stage, ...filters }) {
  const status = { $in: stage ? [stage] : ADMIN_STAGES }
  return pageOf(await (view === 'gis' ? recordRows : plantRows)({ status }), filters)
}

const inReview = { status: 'in_verifier_review' }
const withAdmin = { status: 'changes_requested', returnedByRole: 'admin' }
const VERIFIER_VIEWS = {
  catalog: () => plantRows(inReview),
  gis: () => recordRows(inReview),
  sightings: () => sightingRows(inReview),
  admin: async () => [...await plantRows(withAdmin), ...await recordRows(withAdmin)],
}

export async function verifierQueue({ view, ...filters }) {
  return pageOf(await VERIFIER_VIEWS[view](), filters)
}

export async function pendingForVerifier() {
  const [catalog, gis, sightings] = await Promise.all([
    Plant.countDocuments(inReview),
    Record.countDocuments({ ...inReview, removedAt: null }),
    Sighting.countDocuments(inReview),
  ])
  return { catalog, gis, sightings }
}

// The same plant, in the same town or within a kilometre.
export async function duplicateRecords(id) {
  const record = await findOr404(Record, id, { removedAt: null })
  const others = await Record.aggregate([{
    $geoNear: {
      near: { type: 'Point', coordinates: [...record.location.coordinates] },
      distanceField: 'metres',
      spherical: true,
      query: { plantId: record.plantId, removedAt: null, _id: { $ne: record._id } },
    },
  }])
  const town = record.municipality?.toLowerCase()
  const sameTown = other => Boolean(town) && String(other.provinceId) === String(record.provinceId) &&
    other.municipality?.toLowerCase() === town

  return {
    data: others.filter(other => other.metres <= NEARBY_METRES || sameTown(other)).map(other => ({
      id: String(other._id),
      municipality: other.municipality,
      location: other.location,
      sourceLabel: other.sourceLabel,
      observationYear: other.observationYear,
      status: other.status,
      metres: Math.round(other.metres),
    })),
  }
}
