// What the public website and the app read: only the items of the live version, never a working copy.
import { Province, Release, ReleaseItem } from '../models/index.js'

const SORTS = {
  name: { 'snapshot.tagalogName': 1 },
  '-name': { 'snapshot.tagalogName': -1 },
  scientific: { 'snapshot.scientificName': 1 },
}
const CARD_FIELDS = [
  'slug', 'englishName', 'tagalogName', 'scientificName', 'family', 'summary', 'partsUsed', 'isToxic',
]
const PIN_FIELDS = [
  'location', 'plantSlug', 'provinceCode', 'sourceType', 'sourceLabel', 'observationYear',
  'verificationFlag', 'license',
]

const pick = (source, fields) => Object.fromEntries(fields.map(field => [field, source[field]]))
const mediaUrl = fileId => (fileId ? `/api/media/${fileId}` : undefined)
const containing = text => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')

export const liveRelease = () => Release.findOne({ isLive: true }).lean()

export const releaseInfo = release => release && pick(release, ['version', 'publishedAt', 'changelog'])

const inRelease = (release, itemType, filter = {}) => ({ releaseId: release._id, itemType, ...filter })

async function page(release, itemType, filter, sort, { page: number, limit }, view) {
  const empty = { data: [], meta: { page: number, limit, total: 0 } }
  if (!release) return empty
  const query = inRelease(release, itemType, filter)
  const [items, total] = await Promise.all([
    ReleaseItem.find(query).collation({ locale: 'en' }).sort({ ...sort, _id: 1 })
      .skip((number - 1) * limit).limit(limit).lean(),
    ReleaseItem.countDocuments(query),
  ])
  return { data: items.map(item => view(item.snapshot)), meta: { page: number, limit, total } }
}

export async function listPlants(release, { q, toxic, part, province, sort, ...paging }) {
  const filter = {
    ...(toxic !== undefined && { 'snapshot.isToxic': toxic }),
    ...(part && { 'snapshot.partsUsed': part }),
    ...(q && {
      $or: ['tagalogName', 'englishName', 'scientificName', 'localNames']
        .map(field => ({ [`snapshot.${field}`]: containing(q) })),
    }),
  }
  if (province && release) {
    filter.sourceEntityId = {
      $in: await ReleaseItem.distinct('snapshot.plantId',
        inRelease(release, 'record', { 'snapshot.provinceCode': province })),
    }
  }
  return page(release, 'plant', filter, SORTS[sort], paging,
    snapshot => ({ ...pick(snapshot, CARD_FIELDS), thumbUrl: mediaUrl(snapshot.thumbFileId) }))
}

// Null when the live version has no plant with this slug.
export async function getPlant(release, slug) {
  if (!release) return null
  const item = await ReleaseItem.findOne(inRelease(release, 'plant', { 'snapshot.slug': slug })).lean()
  if (!item) return null

  const { imageFileId, thumbFileId, sourceLinks, ...plant } = item.snapshot
  if (plant.isToxic) delete plant.preparationNotes
  const sources = await ReleaseItem.find(inRelease(release, 'source',
    { sourceEntityId: { $in: sourceLinks.map(link => link.sourceId) } })).sort({ 'snapshot.title': 1 }).lean()

  return {
    ...plant,
    imageUrl: mediaUrl(imageFileId),
    thumbUrl: mediaUrl(thumbFileId),
    sources: sources.map(({ sourceEntityId, snapshot }) => {
      const links = sourceLinks.filter(link => link.sourceId === String(sourceEntityId))
      const locators = links.map(link => link.locator).filter(Boolean)
      return {
        ...snapshot,
        sections: [...new Set(links.map(link => link.section))],
        ...(locators.length && { locators }),
      }
    }),
  }
}

export async function listPins(release, { plant, province, verified, bbox }) {
  if (!release) return { data: [], meta: { total: 0 } }
  const between = (min, max) => ({ $gte: min, $lte: max })
  const items = await ReleaseItem.find(inRelease(release, 'record', {
    ...(plant && { 'snapshot.plantSlug': plant }),
    ...(province && { 'snapshot.provinceCode': province }),
    ...(verified !== undefined && { 'snapshot.verificationFlag': verified ? 'verified' : 'unverified' }),
    ...(bbox && {
      'snapshot.location.coordinates.0': between(bbox[0], bbox[2]),
      'snapshot.location.coordinates.1': between(bbox[1], bbox[3]),
    }),
  })).sort({ sourceEntityId: 1 }).lean()

  const data = items.map(({ snapshot }) =>
    ({ ...pick(snapshot, PIN_FIELDS), thumbUrl: mediaUrl(snapshot.thumbFileId) }))
  return { data, meta: { total: data.length } }
}

// The shape the public map already reads, without the province outlines.
export async function provinceSummary(release, { plant }) {
  if (!release) return { accessed: null, sources: {}, provinces: [] }
  const byPlant = /^[a-f\d]{24}$/i.test(plant) ? 'snapshot.plantId' : 'snapshot.plantSlug'
  const items = await ReleaseItem.find(
    inRelease(release, 'record', plant ? { [byPlant]: plant } : {})).sort({ sourceEntityId: 1 }).lean()

  const sources = new Map()
  const provinces = new Map()
  for (const { snapshot } of items) {
    // A record with no dataset is grouped under the source the Admin typed.
    const dataset = snapshot.datasetKey ?? snapshot.sourceLabel
    sources.set(dataset, { title: snapshot.datasetTitle ?? snapshot.sourceLabel, url: snapshot.datasetUrl ?? '' })

    const id = snapshot.provinceCode
    if (!provinces.has(id)) provinces.set(id, { id, name: snapshot.provinceName, records: new Map() })
    const { records } = provinces.get(id)
    const key = JSON.stringify([snapshot.plantSlug, dataset, snapshot.license])
    if (!records.has(key)) {
      records.set(key, { species: snapshot.plantSlug, dataset, license: snapshot.license, years: {} })
    }
    const { years } = records.get(key)
    years[snapshot.observationYear] = (years[snapshot.observationYear] ?? 0) + 1
  }

  return {
    // The date in the Philippines.
    accessed: new Date(release.publishedAt.getTime() + 8 * 3_600_000).toISOString().slice(0, 10),
    sources: Object.fromEntries(sources),
    provinces: [...provinces.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(province => ({ ...province, records: [...province.records.values()] })),
  }
}

export const listSources = (release, { q, type, ...paging }) => page(release, 'source', {
  ...(type && { 'snapshot.type': type }),
  ...(q && { $or: [{ 'snapshot.title': containing(q) }, { 'snapshot.author': containing(q) }] }),
}, { 'snapshot.title': 1 }, paging, snapshot => snapshot)

export async function listWarnings(release) {
  if (!release) return { data: [] }
  const items = await ReleaseItem.find(inRelease(release, 'setting')).sort({ 'snapshot.key': 1 }).lean()
  return { data: items.map(item => item.snapshot) }
}

const COUNTED = { plant: 'plants', record: 'records', source: 'sources', setting: 'warnings' }

export async function catalogVersion(release) {
  if (!release) return { version: null, publishedAt: null, itemCounts: null }
  const rows = await ReleaseItem.aggregate([
    { $match: { releaseId: release._id } }, { $group: { _id: '$itemType', total: { $sum: 1 } } },
  ])
  const itemCounts = Object.fromEntries(Object.values(COUNTED).map(name => [name, 0]))
  for (const { _id, total } of rows) itemCounts[COUNTED[_id]] = total
  return { version: release.version, publishedAt: release.publishedAt, itemCounts }
}

// The whole live version, for a phone to keep and read offline.
export async function catalogSnapshot(release) {
  const items = release ? await ReleaseItem.find({ releaseId: release._id }).sort({ sourceEntityId: 1 }).lean() : []
  const of = type => items.filter(item => item.itemType === type)
    .map(({ sourceEntityId, snapshot }) => ({ id: String(sourceEntityId), snapshot }))

  const pins = of('record')
  const inProvince = new Map()
  for (const { snapshot } of pins) {
    inProvince.set(snapshot.provinceCode, (inProvince.get(snapshot.provinceCode) ?? 0) + 1)
  }

  return {
    version: release?.version ?? null,
    publishedAt: release?.publishedAt ?? null,
    upToDate: false,
    plants: of('plant').map(({ id, snapshot }) => {
      const { imageFileId, thumbFileId, ...plant } = snapshot
      if (plant.isToxic) delete plant.preparationNotes
      return { id, ...plant, imageUrl: mediaUrl(imageFileId), thumbUrl: mediaUrl(thumbFileId) }
    }),
    mapPins: pins.map(({ id, snapshot }) =>
      ({ id, ...pick(snapshot, PIN_FIELDS), thumbUrl: mediaUrl(snapshot.thumbFileId) })),
    provinces: (await listProvinces()).data.map(province => ({ ...province, records: inProvince.get(province.code) ?? 0 })),
    sources: of('source').map(({ id, snapshot }) => ({ id, ...snapshot })),
    warnings: of('setting').map(({ snapshot }) => snapshot),
  }
}

// Reference data for filters and forms, the same in every version.
export async function listProvinces() {
  const provinces = await Province.find({}, 'code name islandGroup').sort({ name: 1 }).lean()
  return { data: provinces.map(province => pick(province, ['code', 'name', 'islandGroup'])) }
}
