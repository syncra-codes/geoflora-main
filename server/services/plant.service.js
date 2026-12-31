// Catalog entries: the list, one entry with its history, and editing.
import { Plant, Record, Source } from '../models/index.js'
import {
  assertUnlocked, audit, escapeRegex, findOr404, historyOf, invalid, mediaUrl, saveEdit, saveNew,
} from './content.js'
import { deleteImage, saveImage } from './media.service.js'
import { catalogReadiness } from './readiness.js'
import { sourceView } from './source.service.js'
import { labels } from './workflow.service.js'

const FIELDS = [
  'englishName', 'tagalogName', 'scientificName', 'scientificSynonyms', 'family', 'localNames', 'summary',
  'description', 'habitat', 'season', 'partsUsed', 'cultivation', 'reportedUses', 'preparationNotes', 'isToxic',
  'toxicParts', 'toxicWarningText', 'cautions', 'imageCredit', 'imageLicense', 'sourceLinks', 'versionNote',
]
const SORTS = {
  recent: { updatedAt: -1, _id: -1 },
  name: { englishName: 1, _id: 1 },
  '-name': { englishName: -1, _id: -1 },
}

const linkedIds = plant => [...new Set(plant.sourceLinks.map(link => String(link.sourceId)))]
const linkedSources = plant => Source.find({ _id: { $in: linkedIds(plant) } })

export async function listPlants({ q, status, toxic, completeness, hasSources, sort, page, limit }) {
  const text = q && new RegExp(escapeRegex(q), 'i')
  const filter = {
    ...(text && { $or: ['englishName', 'tagalogName', 'scientificName', 'localNames'].map(field => ({ [field]: text })) }),
    ...(status && { status }),
    ...(toxic !== undefined && { isToxic: toxic }),
    ...(completeness && { completeness: completeness === 'complete' ? 100 : { $lt: 100 } }),
    ...(hasSources !== undefined && { 'sourceLinks.0': { $exists: hasSources } }),
  }
  const [plants, total] = await Promise.all([
    Plant.find(filter).collation({ locale: 'en' }).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit),
    Plant.countDocuments(filter),
  ])
  return { data: plants.map(listRow), meta: { page, limit, total } }
}

const listRow = plant => ({
  id: String(plant._id),
  slug: plant.slug,
  englishName: plant.englishName,
  tagalogName: plant.tagalogName,
  scientificName: plant.scientificName,
  isToxic: plant.isToxic,
  completeness: plant.completeness,
  sourceCount: linkedIds(plant).length,
  status: plant.status,
  updatedAt: plant.updatedAt,
  thumbUrl: mediaUrl(plant.thumbFileId),
})

// Entries that already use one of the names, to warn before a second one is made.
export async function findDuplicates({ english, scientific }) {
  const exact = name => new RegExp(`^${escapeRegex(name)}$`, 'i')
  const any = [
    ...(english ? ['englishName', 'tagalogName', 'localNames'].map(field => ({ [field]: exact(english) })) : []),
    ...(scientific ? ['scientificName', 'scientificSynonyms'].map(field => ({ [field]: exact(scientific) })) : []),
  ]
  const plants = any.length ? await Plant.find({ $or: any }).limit(10) : []
  return { data: plants.map(listRow) }
}

async function detail(plant) {
  const [sources, history, recordCount] = await Promise.all([
    linkedSources(plant),
    historyOf('plant', plant._id),
    Record.countDocuments({ plantId: plant._id, removedAt: null }),
  ])
  const data = plant.toObject()
  return {
    ...listRow(plant),
    ...Object.fromEntries(FIELDS.map(field => [field, data[field]])),
    returnedByRole: plant.returnedByRole,
    submittedAt: plant.submittedAt,
    stageEnteredAt: plant.stageEnteredAt,
    createdAt: plant.createdAt,
    imageUrl: mediaUrl(plant.imageFileId),
    checks: catalogReadiness(plant, sources).checks,
    sources: sources.map(sourceView),
    recordCount,
    ...history,
  }
}

export const getPlant = async id => detail(await findOr404(Plant, id))

async function assertSourcesExist(links = []) {
  const ids = [...new Set(links.map(link => link.sourceId))]
  if (await Source.countDocuments({ _id: { $in: ids } }) !== ids.length) {
    throw invalid('sourceLinks', 'A linked source does not exist.')
  }
}

// Stored on every save, so the list can filter on it.
async function measured(plant, fields) {
  const links = fields.sourceLinks ?? plant.sourceLinks
  const sources = await Source.find({ _id: { $in: links.map(link => link.sourceId) } })
  return target => {
    target.set(fields)
    target.completeness = catalogReadiness(target, sources).completeness
  }
}

export async function createPlant(actor, fields) {
  if (!fields.englishName && !fields.tagalogName) throw invalid('englishName', 'Give the plant a name.')
  await assertSourcesExist(fields.sourceLinks)
  const plant = new Plant({ stageEnteredAt: new Date() })
  const fill = await measured(plant, fields)
  fill(plant)
  await saveNew(plant, 'slug', fields.englishName || fields.tagalogName, 'plant')
  await audit(actor, 'create', 'plant', plant._id, `${labels.plant(plant)}: created`)
  return detail(plant)
}

export async function updatePlant(actor, id, fields) {
  const plant = await findOr404(Plant, id)
  await assertSourcesExist(fields.sourceLinks)
  if (await saveEdit('plant', plant, actor, await measured(plant, fields))) {
    await audit(actor, 'update', 'plant', plant._id, `${labels.plant(plant)}: edited`,
      { fields: Object.keys(fields) })
  }
  return getPlant(id)
}

// An old picture that a published version still shows stays where it is.
const discard = fileId => fileId && deleteImage(fileId).catch(error => {
  if (error.code !== 'FILE_IN_RELEASE') throw error
})

export async function setPlantImage(actor, id, buffer, credit) {
  const plant = await findOr404(Plant, id)
  assertUnlocked(plant)
  const old = [plant.imageFileId, plant.thumbFileId]
  const files = await saveImage(buffer, { ownerType: 'plant', ownerId: plant._id, uploadedBy: actor._id })
  try {
    await saveEdit('plant', plant, actor, target => target.set({ ...credit, ...files }))
  } catch (error) {
    await Promise.all([discard(files.imageFileId), discard(files.thumbFileId)])
    throw error
  }
  await audit(actor, 'image', 'plant', plant._id, `${labels.plant(plant)}: picture changed`)
  await Promise.all(old.map(discard))
  return getPlant(id)
}

export async function removePlantImage(actor, id) {
  const plant = await findOr404(Plant, id)
  assertUnlocked(plant)
  const old = [plant.imageFileId, plant.thumbFileId]
  await saveEdit('plant', plant, actor, target => target.set({
    imageFileId: undefined, thumbFileId: undefined, imageCredit: undefined, imageLicense: undefined,
  }))
  await audit(actor, 'image_remove', 'plant', plant._id, `${labels.plant(plant)}: picture removed`)
  await Promise.all(old.map(discard))
  return getPlant(id)
}
