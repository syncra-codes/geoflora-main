// The sources library: citations, where they are used, and reported problems.
import { AppError } from '../middleware/error.middleware.js'
import { Plant, Record, ReleaseItem, Source } from '../models/index.js'
import { audit, checkDocument, escapeRegex, findOr404 } from './content.js'
import { catalogReadiness } from './readiness.js'
import { labels } from './workflow.service.js'

export const sourceView = source => ({
  id: String(source._id),
  title: source.title,
  author: source.author,
  year: source.year,
  type: source.type,
  urlOrRef: source.urlOrRef,
  geographicOnly: source.geographicOnly,
  checkStatus: source.checkStatus,
  problemNote: source.problemNote,
  updatedAt: source.updatedAt,
})

// How many plants and map records cite each of these sources.
async function usageCounts(ids) {
  const [plants, records] = await Promise.all([
    Plant.aggregate([
      { $match: { 'sourceLinks.sourceId': { $in: ids } } },
      { $unwind: '$sourceLinks' },
      { $match: { 'sourceLinks.sourceId': { $in: ids } } },
      // A plant that cites a source in two sections counts once.
      { $group: { _id: { source: '$sourceLinks.sourceId', plant: '$_id' } } },
      { $group: { _id: '$_id.source', total: { $sum: 1 } } },
    ]),
    Record.aggregate([
      { $match: { sourceId: { $in: ids }, removedAt: null } },
      { $group: { _id: '$sourceId', total: { $sum: 1 } } },
    ]),
  ])
  const totals = rows => new Map(rows.map(row => [String(row._id), row.total]))
  const [byPlant, byRecord] = [totals(plants), totals(records)]
  return id => ({ plants: byPlant.get(String(id)) ?? 0, records: byRecord.get(String(id)) ?? 0 })
}

async function withUsage(source) {
  const usageOf = await usageCounts([source._id])
  return { ...sourceView(source), usage: usageOf(source._id) }
}

// Entries with no year come last.
const SORTS = {
  updated: { updatedAt: -1, _id: -1 },
  added: { createdAt: -1, _id: -1 },
  title: { title: 1, _id: 1 },
  year: { year: -1, _id: -1 },
}

export async function listSources({ q, type, checkStatus, sort = 'updated', page, limit }) {
  const text = q && new RegExp(escapeRegex(q), 'i')
  const filter = {
    ...(text && { $or: [{ title: text }, { author: text }] }),
    ...(type && { type }),
    ...(checkStatus && { checkStatus }),
  }
  const [sources, total] = await Promise.all([
    // The collation puts “a” and “A” together.
    Source.find(filter).collation({ locale: 'en' }).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit),
    Source.countDocuments(filter),
  ])
  const usageOf = await usageCounts(sources.map(source => source._id))
  return {
    data: sources.map(source => ({ ...sourceView(source), usage: usageOf(source._id) })),
    meta: { page, limit, total },
  }
}

export const getSource = async id => withUsage(await findOr404(Source, id))

export async function createSource(actor, fields) {
  const source = new Source({ ...fields, createdBy: actor._id })
  await checkDocument(source)
  await source.save()
  await audit(actor, 'create', 'source', source._id, `${source.title}: added`)
  return withUsage(source)
}

// A source that changes can change how complete the plants citing it are.
async function remeasurePlants(sourceId) {
  for (const plant of await Plant.find({ 'sourceLinks.sourceId': sourceId })) {
    const sources = await Source.find({ _id: { $in: plant.sourceLinks.map(link => link.sourceId) } })
    const { completeness } = catalogReadiness(plant, sources)
    // Not an edit of the entry, so its time stays.
    if (completeness !== plant.completeness) {
      await Plant.updateOne({ _id: plant._id }, { completeness }, { timestamps: false })
    }
  }
}

async function change(actor, source, fields, action, summary, metadata) {
  source.set(fields)
  await checkDocument(source)
  await source.save()
  await remeasurePlants(source._id)
  await audit(actor, action, 'source', source._id, `${source.title}: ${summary}`, metadata)
  return withUsage(source)
}

export async function updateSource(actor, id, fields) {
  const source = await findOr404(Source, id)
  // Marking it checked or unchecked closes any reported problem.
  const cleared = fields.checkStatus ? { problemNote: undefined } : {}
  return change(actor, source, { ...fields, ...cleared }, 'update', 'edited', { fields: Object.keys(fields) })
}

export async function reportProblem(actor, id, note) {
  const source = await findOr404(Source, id)
  return change(actor, source, { checkStatus: 'problem_found', problemNote: note },
    'report_problem', 'problem reported', { note })
}

export async function sourceUsage(id) {
  const source = await findOr404(Source, id)
  const [plants, records, published] = await Promise.all([
    Plant.find({ 'sourceLinks.sourceId': source._id }).sort({ englishName: 1 }),
    Record.find({ sourceId: source._id, removedAt: null }).populate('plantId', 'englishName tagalogName')
      .populate('provinceId', 'name'),
    ReleaseItem.exists({ itemType: 'source', sourceEntityId: source._id }),
  ])
  return {
    plants: plants.map(plant => ({
      id: String(plant._id),
      name: labels.plant(plant),
      sections: plant.sourceLinks.filter(link => source._id.equals(link.sourceId)).map(link => link.section),
    })),
    records: records.map(record => ({
      id: String(record._id),
      plantName: record.plantId && labels.plant(record.plantId),
      provinceName: record.provinceId?.name,
    })),
    published: Boolean(published),
  }
}

// Published versions copy their citations, and the next version copies them again for unchanged
// entries, so a source one has held stays.
export async function deleteSource(actor, id) {
  const source = await findOr404(Source, id)
  const used = await Promise.all([
    Plant.exists({ 'sourceLinks.sourceId': source._id }),
    Record.exists({ sourceId: source._id }),
    ReleaseItem.exists({ itemType: 'source', sourceEntityId: source._id }),
  ])
  if (used.some(Boolean)) {
    throw new AppError(409, 'SOURCE_IN_USE', 'An entry, a map record or a published version still uses this source.')
  }
  await source.deleteOne()
  await audit(actor, 'delete', 'source', source._id, `${source.title}: deleted`)
}
