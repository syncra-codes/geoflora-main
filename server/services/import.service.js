// Imports are staged: rows are checked and held in a batch, and become records only when an Admin accepts them.
import { AppError } from '../middleware/error.middleware.js'
import { ImportBatch, NameIssue, Plant, Province, Record } from '../models/index.js'
import { audit, findOr404, invalid } from './content.js'
import { columnsFor, INATURALIST_OBSERVATION } from './import-columns.js'
import { askAboutName } from './name.service.js'
import { findOccurrences } from './occurrence.service.js'
import { readTable } from './spreadsheet.js'

const CONFIDENCE = ['low', 'medium', 'high']
// Rows checked or written at the same time.
const AT_ONCE = 25

const conflict = () =>
  new AppError(409, 'CONFLICT', 'A row was already decided or cannot be accepted. Reload and try again.')

const lower = text => text.toLowerCase().replace(/\s+/g, ' ').trim()
// Genus and species, without the author or variety that may follow.
const binomial = text => lower(text).split(' ').slice(0, 2).join(' ')

async function inChunks(items, work) {
  const results = []
  for (let at = 0; at < items.length; at += AT_ONCE) {
    const settled = await Promise.allSettled(items.slice(at, at + AT_ONCE).map(work))
    const failed = settled.find(result => result.status === 'rejected')
    if (failed) throw failed.reason
    results.push(...settled.map(result => result.value))
  }
  return results
}

// Finds the catalog plants a written name may mean.
async function plantFinder() {
  const [plants, appliedNames] = await Promise.all([
    Plant.find({}, 'englishName tagalogName scientificName localNames scientificSynonyms').lean(),
    NameIssue.find({ status: 'decided', 'applied.plantId': { $ne: null } }, 'label applied.plantId').lean(),
  ])
  const knownPlants = new Set(plants.map(plant => String(plant._id)))
  const names = new Map()
  const synonyms = new Map()
  const add = (index, name, plantId) => {
    if (!name) return
    if (!index.has(name)) index.set(name, new Set())
    index.get(name).add(String(plantId))
  }
  for (const plant of plants) {
    for (const name of [plant.englishName, plant.tagalogName, ...(plant.localNames ?? [])]) {
      if (name) add(names, lower(name), plant._id)
    }
    if (plant.scientificName) {
      add(names, lower(plant.scientificName), plant._id)
      add(names, binomial(plant.scientificName), plant._id)
    }
    for (const name of plant.scientificSynonyms ?? []) {
      add(synonyms, lower(name), plant._id)
      add(synonyms, binomial(name), plant._id)
    }
  }
  for (const issue of appliedNames) {
    const id = String(issue.applied.plantId)
    if (knownPlants.has(id)) add(names, lower(issue.label), id)
  }
  return candidates => {
    for (const [index, synonym] of [[names, false], [synonyms, true]]) {
      for (const candidate of candidates) {
        const ids = index.get(lower(candidate)) ?? index.get(binomial(candidate))
        if (ids) return { ids: [...ids], synonym }
      }
    }
    return { ids: [] }
  }
}

function readPoint({ latitude, longitude, hidden }) {
  if (hidden) return { problem: 'The source hid the exact location.' }
  if (!latitude || !longitude) return { problem: 'No exact coordinates.' }
  const lat = Number(latitude)
  const lng = Number(longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { problem: 'The coordinates are not numbers.' }
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return { problem: 'The coordinates are out of range.' }
  return { coordinates: [lng, lat] }
}

// One key for one sighting of a plant: the same town, or the same spot within about 100 m.
function dedupeKey({ plantId, provinceId, municipality, coordinates, sourceType, year }) {
  const place = municipality ? lower(municipality) : coordinates.map(value => value.toFixed(3)).join(',')
  return [plantId, provinceId, place, sourceType, year ?? ''].join('|')
}

const compact = object =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== ''))

// What the row says, with whatever stops it from becoming a record.
function checkRow({ read, match, looseProvince }, province, point, provinces) {
  const year = read.year ? Number(read.year) : undefined
  const confidence = read.confidence ? lower(read.confidence) : undefined
  const problem = [
    !read.plantName && 'Name the plant.',
    read.plantName && !match.ids.length && 'Plant not found in catalog.',
    match.ids.length > 1 && 'More than one catalog plant has this name.',
    point.problem,
    point.coordinates && !province && 'The point is not in a Luzon province.',
    year !== undefined && !(Number.isInteger(year) && year >= 1500 && year <= new Date().getFullYear())
      && 'The year is not a past or present year.',
    confidence && !CONFIDENCE.includes(confidence) && 'Confidence must be low, medium or high.',
    !read.sourceLabel && 'Say where the record comes from.',
  ].find(Boolean)

  const warnings = []
  if (match.synonym) warnings.push('Matched by a scientific synonym.')
  if (province && read.provinceName) {
    const written = lower(read.provinceName)
    const is = ({ name, aliases = [] }) => [name, ...aliases].some(known => lower(known) === written)
    // An export's text only counts against the point if it clearly names another province.
    if (!is(province) && (!looseProvince || provinces.some(is))) {
      warnings.push(`The file says ${read.provinceName}, but the point is in ${province.name}.`)
    }
  }
  const uncertainty = Number(read.uncertainty)
  return {
    problem,
    warning: warnings.join(' '),
    plantId: match.ids.length === 1 ? match.ids[0] : undefined,
    unknownName: read.plantName && !match.ids.length && province ? read.plantName : undefined,
    year: Number.isInteger(year) ? year : undefined,
    confidence: CONFIDENCE.includes(confidence) ? confidence : undefined,
    uncertainty: read.uncertainty && uncertainty >= 0 ? uncertainty : undefined,
  }
}

// items: what each row says, and the plants it may mean.
async function buildRows(items) {
  const provinces = await Province.find({}, 'name aliases').lean()
  // Many rows share a spot.
  const looked = new Map()
  const provinceAt = coordinates => {
    const key = coordinates.join()
    if (!looked.has(key)) looked.set(key, Province.findByPoint(coordinates))
    return looked.get(key)
  }

  return inChunks(items, async item => {
    const { read, rowNumber } = item
    const point = readPoint(read)
    const province = point.coordinates ? await provinceAt(point.coordinates) : null
    const checked = checkRow(item, province, point, provinces)
    return {
      ...checked,
      provinceId: province?._id,
      coordinates: point.coordinates,
      fields: compact({
        rowNumber,
        plantName: read.plantName,
        plantId: checked.plantId,
        municipality: read.municipality,
        barangay: read.barangay,
        namedPlace: read.namedPlace,
        sourceType: read.sourceType,
        sourceLabel: read.sourceLabel,
        year: checked.year,
        confidence: checked.confidence,
        coordinateUncertaintyM: checked.uncertainty,
        datasetKey: read.datasetKey,
        datasetTitle: read.datasetTitle,
        datasetUrl: read.datasetUrl,
        license: read.license,
      }),
    }
  })
}

const keyOf = ({ fields, provinceId, coordinates }) => dedupeKey({
  plantId: fields.plantId, provinceId, coordinates,
  municipality: fields.municipality, sourceType: fields.sourceType, year: fields.year,
})

const observationKey = (plantId, url) =>
  url?.startsWith(INATURALIST_OBSERVATION) ? [`${plantId}|${url}`] : []

// Keys of what the map already holds for these plants, however it got there.
async function keysOnMap(rows) {
  const plantIds = [...new Set(rows.map(row => row.fields.plantId).filter(Boolean))]
  const records = await Record.find({ plantId: { $in: plantIds }, removedAt: null },
    'plantId provinceId municipality location sourceType observationYear datasetUrl').lean()
  return new Set(records.flatMap(record => [
    dedupeKey({
      plantId: record.plantId,
      provinceId: record.provinceId,
      municipality: record.municipality,
      coordinates: record.location.coordinates,
      sourceType: record.sourceType,
      year: record.observationYear,
    }),
    ...observationKey(record.plantId, record.datasetUrl),
  ]))
}

async function flagged(rows) {
  const onMap = await keysOnMap(rows.filter(row => !row.problem))
  const inFile = new Set()
  return rows.map(row => {
    const { problem, warning, provinceId, coordinates, fields } = row
    let flag = 'error'
    let reason = problem
    if (!problem) {
      fields.dedupeKey = keyOf(row)
      const keys = [fields.dedupeKey, ...observationKey(fields.plantId, fields.datasetUrl)]
      const repeat = (keys.some(key => onMap.has(key)) && 'May already be on the map.')
        || (keys.some(key => inFile.has(key)) && 'Appears earlier in this import.')
      for (const key of keys) inFile.add(key)
      flag = repeat ? 'duplicate' : warning ? 'closer' : 'ready'
      reason = [repeat, warning].filter(Boolean).join(' ')
    }
    return {
      fields: compact({ ...fields, reason }),
      flag,
      provinceId,
      location: coordinates && { type: 'Point', coordinates },
    }
  })
}

async function view(batch) {
  const [plants, provinces] = await Promise.all([
    Plant.find({ _id: { $in: batch.rows.map(row => row.fields.plantId).filter(Boolean) } },
      'englishName tagalogName scientificName status').lean(),
    Province.find({ _id: { $in: batch.rows.map(row => row.provinceId).filter(Boolean) } }, 'code name').lean(),
  ])
  const byId = list => new Map(list.map(({ _id, ...item }) => [String(_id), { id: String(_id), ...item }]))
  const plantOf = byId(plants)
  const provinceOf = byId(provinces)
  const counts = { total: batch.rows.length, ready: 0, duplicate: 0, closer: 0, error: 0, accepted: 0, rejected: 0 }

  const rows = batch.rows.map(row => {
    counts[row.flag] += 1
    if (row.decision !== 'pending') counts[row.decision] += 1
    const { plantId, dedupeKey: _key, ...fields } = row.fields
    return {
      id: String(row._id),
      ...fields,
      plant: plantOf.get(String(plantId)),
      province: provinceOf.get(String(row.provinceId)),
      location: row.location?.coordinates
        ? { type: 'Point', coordinates: [...row.location.coordinates] } : undefined,
      flag: row.flag,
      decision: row.decision,
      recordId: row.recordId ? String(row.recordId) : undefined,
    }
  })
  return {
    id: String(batch._id),
    origin: batch.origin,
    sourceLabel: batch.sourceLabel,
    fileName: batch.fileName,
    status: batch.status,
    createdAt: batch.createdAt,
    report: batch.report,
    counts,
    rows,
  }
}

function countsOf(rows = []) {
  const counts = { total: rows.length, ready: 0, duplicate: 0, closer: 0, error: 0, accepted: 0, rejected: 0 }
  for (const row of rows) {
    counts[row.flag] += 1
    if (row.decision !== 'pending') counts[row.decision] += 1
  }
  return counts
}

export async function listImports({ page, limit }) {
  const [batches, total] = await Promise.all([
    ImportBatch.find({}, 'origin sourceLabel fileName status createdAt rows.flag rows.decision')
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ImportBatch.countDocuments(),
  ])
  return {
    data: batches.map(batch => ({
      id: String(batch._id),
      origin: batch.origin,
      sourceLabel: batch.sourceLabel,
      fileName: batch.fileName,
      status: batch.status,
      createdAt: batch.createdAt,
      counts: countsOf(batch.rows),
    })),
    meta: { page, limit, total },
  }
}

export const getImport = async id => view(await findOr404(ImportBatch, id))

export async function stageUpload(actor, file, settings) {
  if (!file) throw invalid('file', 'Choose a spreadsheet file.')
  const { header, rows: table } = await readTable(file, settings)
  const profile = columnsFor(header)
  if (!profile) throw invalid('file', 'The file needs Plant, Latitude and Longitude columns.')
  if (!table.length) throw invalid('file', 'The file has no rows under the headings.')

  const find = await plantFinder()
  const built = await buildRows(table.map(({ rowNumber, cells }) => {
    const read = profile.read(cells)
    const match = read.plantName ? find(read.names) : { ids: [] }
    return { rowNumber, read, match, looseProvince: profile.looseProvince }
  }))
  const batch = await ImportBatch.create({
    origin: 'excel',
    sourceLabel: profile.label,
    fileName: file.originalname.slice(0, 200),
    uploadedBy: actor._id,
    rows: await flagged(built),
  })

  // One question for the Verifier about each name the catalog does not have.
  const unknown = new Map()
  for (const { unknownName, fields } of built) {
    if (unknownName && !unknown.has(lower(unknownName))) unknown.set(lower(unknownName), [unknownName, fields.rowNumber])
  }
  for (const [name, datasetRow] of unknown.values()) {
    await askAboutName(name, 'An import used this name, which no catalog entry has. Which plant is it?', { datasetRow })
  }

  await audit(actor, 'stage', 'import', batch._id, `${batch.fileName}: ${built.length} rows held for review`,
    { count: built.length })
  return view(batch)
}

// Fetches what GBIF and iNaturalist know about the chosen plants, and holds it like a spreadsheet's rows.
export async function stageOccurrences(actor, { plantIds, sources }, settings) {
  const ids = [...new Set(plantIds.map(id => id.toLowerCase()))]
  const found = await Plant.find({ _id: { $in: ids } },
    'englishName tagalogName scientificName scientificSynonyms').lean()
  if (found.length !== ids.length) throw invalid('plantIds', 'A plant is not in the catalog.')
  const byId = new Map(found.map(plant => [String(plant._id), plant]))

  const { items, report } = await findOccurrences(ids.map(id => byId.get(id)), sources, settings)
  const built = (await buildRows(items.map((item, index) => ({ ...item, rowNumber: index + 1, looseProvince: true }))))
    // Only Luzon is kept: a point anywhere else is not the Admin's to fix.
    .filter(row => !row.coordinates || row.provinceId)
  const rows = await flagged(built)
  for (const entry of report.sources) {
    const theirs = rows.filter(row => row.fields.sourceType === entry.source)
    entry.found = theirs.length
    // Rows whose dataset could not be named: the Admin can fill it in on the record.
    if (entry.source === 'GBIF') entry.untitled = theirs.filter(row => !row.fields.datasetTitle).length
  }

  const batch = await ImportBatch.create({
    origin: 'occurrence_fetch',
    sourceLabel: report.sources.map(entry => entry.source).join(' and '),
    uploadedBy: actor._id,
    // With nothing to decide, there is nothing to leave open.
    status: rows.length ? 'staged' : 'closed',
    report,
    rows,
  })
  await audit(actor, 'stage', 'import', batch._id, `${batch.sourceLabel}: ${rows.length} rows held for review`,
    { count: rows.length })
  return view(batch)
}

// Spreadsheet rows become drafts; fetched occurrences go straight to the Admin's review queue.
function recordFrom(batch, { fields, provinceId, location }) {
  const now = new Date()
  const record = new Record({
    plantId: fields.plantId,
    location: { type: 'Point', coordinates: [...location.coordinates] },
    provinceId,
    coordinateUncertaintyM: fields.coordinateUncertaintyM,
    municipality: fields.municipality,
    barangay: fields.barangay,
    namedPlace: fields.namedPlace,
    sourceType: fields.sourceType,
    sourceLabel: fields.sourceLabel,
    observationYear: fields.year,
    confidence: fields.confidence,
    datasetKey: fields.datasetKey,
    datasetTitle: fields.datasetTitle,
    datasetUrl: fields.datasetUrl,
    license: fields.license,
    importBatchId: batch._id,
    dedupeKey: fields.dedupeKey,
    ...(batch.origin === 'occurrence_fetch' && { status: 'in_admin_review', submittedAt: now, stageEnteredAt: now }),
  })
  // Found from this point when the row was staged.
  record.$locals.province = { _id: provinceId }
  return record
}

export async function decideRows(actor, id, decision, rowIds) {
  const batch = await findOr404(ImportBatch, id)
  // Rows are never removed or reordered, so a row's position stands for it.
  const positions = new Map(batch.rows.map((row, position) => [String(row._id), position]))
  const chosen = [...new Set(rowIds.map(rowId => rowId.toLowerCase()))].map(rowId => positions.get(rowId))
  if (chosen.includes(undefined)) throw invalid('rowIds', 'A row is not in this import.')
  const rows = chosen.map(position => batch.rows[position])
  const accepting = decision === 'accepted'
  if (rows.some(row => row.decision !== 'pending' || (accepting && row.flag === 'error'))) throw conflict()

  const records = accepting ? rows.map(row => recordFrom(batch, row)) : []
  const perRow = change => Object.fromEntries(chosen.flatMap(change))
  const waiting = perRow(position => [[`rows.${position}.decision`, 'pending']])

  // One write marks the rows, and only if all are still waiting, so two requests cannot both take them.
  const claim = await ImportBatch.updateOne({ _id: batch._id, ...waiting }, {
    $set: perRow((position, n) => [
      [`rows.${position}.decision`, decision],
      ...(accepting ? [[`rows.${position}.recordId`, records[n]._id]] : []),
    ]),
  })
  if (!claim.modifiedCount) throw conflict()
  try {
    await inChunks(records, record => record.save())
  } catch (error) {
    // All or none: what was written is taken back and the rows wait again.
    await Record.deleteMany({ _id: { $in: records.map(record => record._id) } })
    await ImportBatch.updateOne({ _id: batch._id },
      { $set: waiting, $unset: perRow(position => [[`rows.${position}.recordId`, '']]) })
    throw error
  }
  await ImportBatch.updateOne({ _id: batch._id, 'rows.decision': { $ne: 'pending' } }, { status: 'closed' })

  await audit(actor, accepting ? 'accept' : 'reject', 'import', batch._id,
    `${batch.fileName ?? batch.sourceLabel}: ${rows.length} rows ${decision}`, { count: rows.length })
  return getImport(id)
}
