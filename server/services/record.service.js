// Map records: an exact place where a plant was recorded.
import { Plant, Province, Record, Source } from '../models/index.js'
import {
  assertUnlocked, audit, checkDocument, escapeRegex, findOr404, historyOf, invalid, isId, mediaUrl, saveEdit,
} from './content.js'
import { recordReadiness } from './readiness.js'
import { sourceView } from './source.service.js'
import { labels } from './workflow.service.js'

const FIELDS = [
  'coordinateUncertaintyM', 'municipality', 'barangay', 'namedPlace', 'sourceLabel', 'datasetKey', 'datasetTitle',
  'datasetUrl', 'license', 'confidenceNote', 'observationYear', 'confidence', 'verificationFlag', 'sourceType',
]
const PLANT_NAMES = 'englishName tagalogName scientificName status'
const PROVINCE_NAMES = 'code name'
const current = { removedAt: null }

// null takes a value out again.
const emptied = fields => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value ?? undefined]))

const plantView = plant => plant && {
  id: String(plant._id),
  englishName: plant.englishName,
  tagalogName: plant.tagalogName,
  scientificName: plant.scientificName,
  status: plant.status,
}
const provinceView = province => province && { id: String(province._id), code: province.code, name: province.name }
const pointView = ({ type, coordinates }) => ({ type, coordinates: [...coordinates] })

// record: populated with its plant and province.
const listRow = record => ({
  id: String(record._id),
  plant: plantView(record.plantId),
  province: provinceView(record.provinceId),
  location: pointView(record.location),
  ...Object.fromEntries(FIELDS.map(field => [field, record[field]])),
  status: record.status,
  updatedAt: record.updatedAt,
})

const populated = query => query.populate('plantId', PLANT_NAMES).populate('provinceId', PROVINCE_NAMES)

// A search on the plant's names or the place.
async function matching(q) {
  const text = new RegExp(escapeRegex(q), 'i')
  const plants = await Plant.find({ $or: [{ englishName: text }, { tagalogName: text }, { scientificName: text }] }, '_id')
  return {
    $or: [{ municipality: text }, { barangay: text }, { namedPlace: text },
      { plantId: { $in: plants.map(plant => plant._id) } }],
  }
}

export async function listRecords({ q, plantId, provinceId, status, page, limit }) {
  const filter = {
    ...current,
    ...(plantId && { plantId }),
    ...(provinceId && { provinceId }),
    ...(status && { status }),
    ...(q && await matching(q)),
  }
  const [records, total] = await Promise.all([
    populated(Record.find(filter).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)),
    Record.countDocuments(filter),
  ])
  return { data: records.map(listRow), meta: { page, limit, total } }
}

async function detail(record) {
  const plant = await Plant.findById(record.plantId, PLANT_NAMES)
  const [province, source, history] = await Promise.all([
    Province.findById(record.provinceId, PROVINCE_NAMES),
    record.sourceId ? Source.findById(record.sourceId) : null,
    historyOf('record', record._id),
  ])
  return {
    ...listRow(record),
    plant: plantView(plant),
    province: provinceView(province),
    sourceId: record.sourceId ? String(record.sourceId) : undefined,
    source: source ? sourceView(source) : undefined,
    imageUrl: mediaUrl(record.imageFileId),
    returnedByRole: record.returnedByRole,
    createdAt: record.createdAt,
    checks: recordReadiness(record, plant).checks,
    ...history,
  }
}

export const getRecord = async id => detail(await findOr404(Record, id, current))

async function assertLinks({ plantId, sourceId }) {
  if (plantId !== undefined && !(isId(plantId) && await Plant.exists({ _id: plantId }))) {
    throw invalid('plantId', 'Choose a plant from the catalog.')
  }
  if (sourceId && !await Source.exists({ _id: sourceId })) throw invalid('sourceId', 'That source does not exist.')
}

export async function createRecord(actor, fields) {
  await assertLinks(fields)
  const record = new Record({ ...emptied(fields), sourceType: 'Manual' })
  await checkDocument(record)
  await record.save()
  await audit(actor, 'create', 'record', record._id, `${labels.record(record)}: created`)
  return detail(record)
}

export async function updateRecord(actor, id, fields) {
  const record = await findOr404(Record, id, current)
  await assertLinks(fields)
  const apply = target => target.set(emptied(fields))
  if (await saveEdit('record', record, actor, apply)) {
    await audit(actor, 'update', 'record', record._id, `${labels.record(record)}: edited`,
      { fields: Object.keys(fields) })
  }
  return getRecord(id)
}

// Kept, so that the map history stays. It leaves the public map at the next release.
export async function removeRecord(actor, id) {
  const record = await findOr404(Record, id, current)
  assertUnlocked(record)
  record.$where = { status: record.status, updatedAt: record.updatedAt }
  record.removedAt = new Date()
  await record.save()
  await audit(actor, 'delete', 'record', record._id, `${labels.record(record)}: deleted`)
}

// Every plant with how much of the map it has.
export async function mapPlants({ q, page, limit }) {
  const text = q && new RegExp(escapeRegex(q), 'i')
  const filter = text ? { $or: ['englishName', 'tagalogName', 'scientificName'].map(field => ({ [field]: text })) } : {}
  const [plants, total] = await Promise.all([
    Plant.find(filter, PLANT_NAMES).collation({ locale: 'en' }).sort({ englishName: 1, _id: 1 })
      .skip((page - 1) * limit).limit(limit),
    Plant.countDocuments(filter),
  ])
  const counted = await Record.aggregate([
    { $match: { ...current, plantId: { $in: plants.map(plant => plant._id) } } },
    { $group: { _id: '$plantId', records: { $sum: 1 }, provinces: { $addToSet: '$provinceId' } } },
  ])
  const byPlant = new Map(counted.map(row => [String(row._id), row]))

  return {
    data: plants.map(plant => ({
      ...plantView(plant),
      recordCount: byPlant.get(String(plant._id))?.records ?? 0,
      provinceCount: byPlant.get(String(plant._id))?.provinces.length ?? 0,
    })),
    meta: { page, limit, total },
  }
}

export async function provinceList() {
  const provinces = await Province.find({}, 'code name islandGroup').sort({ name: 1 })
  return {
    data: provinces.map(province => ({ ...provinceView(province), islandGroup: province.islandGroup })),
  }
}
