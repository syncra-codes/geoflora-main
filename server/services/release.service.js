// Published versions: frozen copies of what the public reads. Working copies are never served.
// The local database is a single server, so there is no transaction: a new version is written
// while it is not live, and the live pointer moves last, in guarded writes.
import { isDeepStrictEqual } from 'node:util'
import { AppError } from '../middleware/error.middleware.js'
import { AppSetting, Plant, Province, Record, Release, ReleaseItem, Source, User } from '../models/index.js'
import { recordAudit } from './audit.service.js'
import { reconcilePublicVisibility } from './media.service.js'
import { catalogReadiness, recordReadiness } from './readiness.js'
import {
  assertMay, idsStillUndoable, labels, markPublished, promoteSettledSightings, returnToDraft,
} from './workflow.service.js'

// The screens call this role the Admin.
const ADMIN = 'super_admin'
const SEMVER = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/

// Listed one by one, so that nothing new reaches the public by accident.
const PLANT_FIELDS = [
  'slug', 'englishName', 'tagalogName', 'scientificName', 'scientificSynonyms', 'family', 'localNames',
  'summary', 'description', 'habitat', 'season', 'partsUsed', 'cultivation', 'reportedUses', 'preparationNotes',
  'isToxic', 'toxicParts', 'toxicWarningText', 'cautions', 'imageCredit', 'imageLicense', 'imageFileId',
  'thumbFileId',
]
const RECORD_FIELDS = [
  'plantId', 'location', 'coordinateUncertaintyM', 'municipality', 'barangay', 'namedPlace', 'sourceLabel',
  'sourceId', 'datasetKey', 'datasetTitle', 'datasetUrl', 'license', 'confidenceNote', 'sourceType',
  'imageFileId', 'thumbFileId', 'observationYear', 'confidence', 'verificationFlag',
]
const SOURCE_FIELDS = ['title', 'author', 'year', 'type', 'urlOrRef']
const SETTING_FIELDS = ['key', 'title', 'body', 'type', 'appliesTo', 'severity']

const CHECKS = [
  ['complete', 'Entries are complete'],
  ['sources_linked', 'Sources are linked'],
  ['toxic_warned', 'Toxic plants are warned'],
  ['sources_sound', 'Sources are sound'],
]
// Which check each missing readiness field belongs to. The rest are about completeness.
const SOURCE_FIELD_NAMES = new Set(['sourceLinks', 'safetySource', 'sourceLabel'])

const invalid = details => new AppError(400, 'VALIDATION_ERROR', 'Check the fields and try again.', details)
const conflict = (message = 'Someone else published or rolled back. Reload and try again.') =>
  new AppError(409, 'CONFLICT', message)
const notFound = () => new AppError(404, 'NOT_FOUND', 'That version does not exist.')

const keyOf = (type, id) => `${type}:${id}`
const pick = (source, fields) => Object.fromEntries(fields.map(field => [field, source[field]]))
// Plain JSON, as the database will keep it: ids as text, unset and empty objects left out.
const plain = value => JSON.parse(JSON.stringify(value, (_key, child) =>
  (child?.constructor === Object && !Object.keys(child).length ? undefined : child)))

function plantSnapshot(plant) {
  const snapshot = pick(plant, PLANT_FIELDS)
  if (plant.isToxic) delete snapshot.preparationNotes
  snapshot.sourceLinks = plant.sourceLinks.map(link => pick(link, ['section', 'sourceId', 'locator']))
  return plain(snapshot)
}

const recordSnapshot = (record, plantSlug, province) => plain({
  ...pick(record, RECORD_FIELDS), plantSlug, provinceCode: province?.code, provinceName: province?.name,
})

async function provincesOf(records) {
  const provinces = await Province.find(
    { _id: { $in: records.map(record => record.provinceId) } }, 'code name').lean()
  return new Map(provinces.map(province => [String(province._id), province]))
}

const liveRelease = () => Release.findOne({ isLive: true }).lean()
// A version has a date only once it has gone live, so one left half written is never shown.
const WENT_LIVE = { publishedAt: { $ne: null } }
const itemsOf = async release => (release ? ReleaseItem.find({ releaseId: release._id }).lean() : [])

const compare = (a, b) => {
  const [x, y] = [a, b].map(version => version.split('.').map(Number))
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}
const highestVersion = async () =>
  (await Release.find({}, 'version').lean()).map(release => release.version).sort(compare).at(-1)

// The live items with the chosen changes applied: what the next version would hold.
async function assemble(liveItems, { plants, records, removals }) {
  const held = type => new Map(liveItems
    .filter(item => item.itemType === type)
    .map(item => [String(item.sourceEntityId), item.snapshot]))
  const nextPlants = held('plant')
  const nextRecords = held('record')

  for (const record of removals) nextRecords.delete(String(record._id))
  for (const plant of plants) nextPlants.set(String(plant._id), plantSnapshot(plant))
  const slugOf = plantId => nextPlants.get(String(plantId))?.slug
  const provinces = await provincesOf(records)
  for (const record of records) {
    nextRecords.set(String(record._id),
      recordSnapshot(record, slugOf(record.plantId), provinces.get(String(record.provinceId))))
  }
  for (const [id, snapshot] of nextRecords) {
    nextRecords.set(id, plain({ ...snapshot, plantSlug: slugOf(snapshot.plantId) }))
  }

  const sourceIds = [
    ...[...nextPlants.values()].flatMap(plant => plant.sourceLinks.map(link => link.sourceId)),
    ...[...nextRecords.values()].map(record => record.sourceId).filter(Boolean),
  ]
  const [sources, settings] = await Promise.all([
    Source.find({ _id: { $in: sourceIds } }).lean(),
    AppSetting.find().sort({ key: 1 }).lean(),
  ])

  const items = (type, entries) => entries.map(([id, snapshot]) => ({ type, id, snapshot }))
  return {
    sources,
    items: [
      ...items('plant', [...nextPlants]),
      ...items('record', [...nextRecords]),
      ...items('source', sources.map(source => [String(source._id), plain(pick(source, SOURCE_FIELDS))])),
      ...items('setting', settings.map(setting => [String(setting._id), plain(pick(setting, SETTING_FIELDS))])),
    ],
  }
}

const countsOf = items => {
  const count = type => items.filter(item => (item.type ?? item.itemType) === type).length
  return { plants: count('plant'), records: count('record'), sources: count('source'), warnings: count('setting') }
}

const nameOf = (type, snapshot) => (type === 'plant' ? labels.plant(snapshot) : labels.record(snapshot))

function releaseChecks(chosen, { items, sources }) {
  const problems = Object.fromEntries(CHECKS.map(([key]) => [key, []]))
  const report = (check, type, id, name, message) =>
    problems[check].push({ type, id: String(id), name, message })

  // Soundness has its own check, so it does not also count as a missing link.
  const usable = sources.map(source => ({ ...source, checkStatus: 'checked' }))
  const plantsById = new Map(items.filter(item => item.type === 'plant').map(item => [item.id, item.snapshot]))
  const assess = (type, doc, { checks }) => {
    for (const { field, message, passed } of checks) {
      // Warnings are checked below, for carried items too.
      if (passed || field === 'toxicWarningText') continue
      const text = field === 'plantId' ? 'Publish its plant too.' : message
      report(SOURCE_FIELD_NAMES.has(field) ? 'sources_linked' : 'complete', type, doc._id, labels[type](doc), text)
    }
  }
  for (const plant of chosen.plants) assess('plant', plant, catalogReadiness(plant, usable))
  for (const record of chosen.records) {
    assess('record', record, recordReadiness(record, plantsById.get(String(record.plantId))))
  }

  const flagged = new Map(sources
    .filter(source => source.checkStatus === 'problem_found')
    .map(source => [String(source._id), source]))
  for (const { type, id, snapshot } of items) {
    if (type !== 'plant' && type !== 'record') continue
    if (type === 'plant' && snapshot.isToxic && !snapshot.toxicWarningText) {
      report('toxic_warned', type, id, nameOf(type, snapshot), 'Write the toxic warning.')
    }
    const linked = type === 'plant' ? snapshot.sourceLinks.map(link => link.sourceId) : [snapshot.sourceId]
    for (const sourceId of new Set(linked)) {
      const source = flagged.get(sourceId)
      if (source) {
        report('sources_sound', type, id, nameOf(type, snapshot),
          `The source "${source.title}" has a reported problem.`)
      }
    }
  }

  return CHECKS.map(([key, label]) => ({ key, label, passed: !problems[key].length, problems: problems[key] }))
}

function assertPasses(checks) {
  const failed = checks.filter(check => !check.passed)
  if (!failed.length) return
  const details = failed.flatMap(check => check.problems.map(problem =>
    ({ field: check.key, message: `${problem.name}: ${problem.message}` })))
  if (failed.some(check => check.key === 'sources_sound')) {
    throw new AppError(409, 'SOURCE_PROBLEM', 'A linked source has a reported problem. Fix it first.', details)
  }
  throw invalid(details)
}

const inLive = liveItems => new Set(liveItems.map(item => keyOf(item.itemType, item.sourceEntityId)))

// The documents behind the Admin's selection, after checking each may be published.
async function loadChoice(selection, liveItems, now) {
  const idsOf = type => [...new Set(selection.filter(item => item.type === type).map(item => String(item.id)))]
  const [plantIds, recordIds] = [idsOf('plant'), idsOf('record')]
  const [plants, records, openPlants, openRecords] = await Promise.all([
    Plant.find({ _id: { $in: plantIds } }).lean(),
    Record.find({ _id: { $in: recordIds } }).lean(),
    idsStillUndoable('plant', now),
    idsStillUndoable('record', now),
  ])
  if (plants.length !== plantIds.length || records.length !== recordIds.length) {
    throw invalid([{ field: 'items', message: 'An item no longer exists. Reload the list.' }])
  }

  const live = inLive(liveItems)
  const removals = records.filter(record => record.removedAt)
  const kept = records.filter(record => !record.removedAt)
  const refused = [
    ...plants.filter(plant => plant.status !== 'approved' || openPlants.has(String(plant._id)))
      .map(plant => labels.plant(plant)),
    ...kept.filter(record => record.status !== 'approved' || openRecords.has(String(record._id)))
      .map(record => labels.record(record)),
    ...removals.filter(record => !live.has(keyOf('record', record._id))).map(record => labels.record(record)),
  ]
  if (refused.length) {
    throw invalid(refused.map(name => ({ field: 'items', message: `${name} is not waiting to be published.` })))
  }
  return { plants, records: kept, removals }
}

async function moveLivePointer(from, to, changes = {}) {
  if (from) {
    const { modifiedCount } = await Release.updateOne({ _id: from, isLive: true }, { isLive: false })
    if (!modifiedCount) throw conflict()
  }
  try {
    await Release.updateOne({ _id: to }, { isLive: true, ...changes })
  } catch (error) {
    if (from) await Release.updateOne({ _id: from }, { isLive: true })
    throw error.code === 11000 ? conflict() : error
  }
}

const filesShown = items => items
  .flatMap(item => [item.snapshot.imageFileId, item.snapshot.thumbFileId])
  .filter(Boolean)

const view = (release, counts, publisher) => ({
  version: release.version,
  changelog: release.changelog,
  publishedAt: release.publishedAt,
  publishedBy: { id: String(release.publishedBy), name: publisher },
  isLive: release.isLive,
  rolledBackFrom: release.rolledBackFrom,
  counts,
})

export async function publishRelease({ actor, version, changelog, items: selection, now = new Date() }) {
  assertMay(actor, ADMIN)
  const text = changelog.trim()
  if (!SEMVER.test(version)) throw invalid([{ field: 'version', message: 'Use a version such as 1.0.0.' }])
  if (!text || text.length > 500) {
    throw invalid([{ field: 'changelog', message: 'Write 1 to 500 characters.' }])
  }
  const highest = await highestVersion()
  if (highest && compare(version, highest) <= 0) throw conflict(`Use a version higher than ${highest}.`)

  const live = await liveRelease()
  // Building on nothing would drop everything already published.
  if (!live && await Release.exists(WENT_LIVE)) {
    throw conflict('No version is live. Restore one from the version history first.')
  }
  const liveItems = await itemsOf(live)
  const chosen = await loadChoice(selection, liveItems, now)
  const next = await assemble(liveItems, chosen)

  const warnings = list => list.map(item => item.snapshot).sort((a, b) => a.key.localeCompare(b.key))
  if (!selection.length && isDeepStrictEqual(
    warnings(liveItems.filter(item => item.itemType === 'setting')),
    warnings(next.items.filter(item => item.type === 'setting')))) {
    throw invalid([{ field: 'items', message: 'Choose at least one change.' }])
  }
  assertPasses(releaseChecks(chosen, next))

  const release = new Release({ version, changelog: text, publishedBy: actor._id, publishedAt: null })
  const documents = next.items.map(({ type, id, snapshot }) =>
    new ReleaseItem({ releaseId: release._id, itemType: type, sourceEntityId: id, snapshot }))
  await Promise.all([release.validate(), ...documents.map(document => document.validate())])

  try {
    await release.save()
  } catch (error) {
    throw error.code === 11000 ? conflict() : error
  }
  try {
    await ReleaseItem.insertMany(documents)
    await moveLivePointer(live?._id, release._id, { publishedAt: now })
  } catch (error) {
    await ReleaseItem.deleteMany({ releaseId: release._id })
    await Release.deleteOne({ _id: release._id })
    throw error
  }

  await reconcilePublicVisibility(filesShown(next.items))
  await markPublished('plant', chosen.plants.map(plant => plant._id))
  await markPublished('record', chosen.records.map(record => record._id))
  const counts = countsOf(next.items)
  await recordAudit({
    actor,
    action: 'release.publish',
    targetType: 'release',
    targetId: release._id,
    summary: `Published version ${version}`,
    metadata: { version, ...counts },
  })
  release.set({ isLive: true, publishedAt: now })
  return view(release, counts, actor.displayName)
}

// Working copies keep their content. A published one that is not what is now live becomes a draft.
async function returnChanged(restoredItems, now) {
  const restored = new Map(restoredItems.map(item => [keyOf(item.itemType, item.sourceEntityId), item.snapshot]))
  const [plants, records] = await Promise.all([
    Plant.find({ status: 'published' }).lean(),
    Record.find({ status: 'published', removedAt: null }).lean(),
  ])
  const [provinces, recordPlants] = await Promise.all([
    provincesOf(records),
    Plant.find({ _id: { $in: records.map(record => record.plantId) } }, 'slug').lean(),
  ])
  const slugs = new Map(recordPlants.map(plant => [String(plant._id), plant.slug]))
  const changed = (type, doc, snapshot) => !isDeepStrictEqual(snapshot, restored.get(keyOf(type, doc._id)))

  await returnToDraft('plant', plants
    .filter(plant => changed('plant', plant, plantSnapshot(plant)))
    .map(plant => plant._id), now)
  await returnToDraft('record', records
    .filter(record => changed('record', record, recordSnapshot(
      record, slugs.get(String(record.plantId)), provinces.get(String(record.provinceId)))))
    .map(record => record._id), now)
}

export async function rollbackRelease({ actor, version, reason, now = new Date() }) {
  assertMay(actor, ADMIN)
  const text = reason.trim()
  if (text.length < 10 || text.length > 500) {
    throw invalid([{ field: 'reason', message: 'Write 10 to 500 characters.' }])
  }
  const [target, live] = await Promise.all([Release.findOne({ version, ...WENT_LIVE }).lean(), liveRelease()])
  if (!target) throw notFound()
  // With nothing live, any version may be restored.
  if (live && compare(version, live.version) >= 0) throw conflict('Choose a version older than the live one.')

  await moveLivePointer(live?._id, target._id, { rolledBackFrom: live?.version })
  const items = await itemsOf(target)
  await reconcilePublicVisibility(filesShown(items))
  await returnChanged(items, now)
  await recordAudit({
    actor,
    action: 'release.rollback',
    targetType: 'release',
    targetId: target._id,
    summary: live ? `Rolled back from ${live.version} to ${version}` : `Restored version ${version}`,
    metadata: { from: live?.version, to: version, reason: text },
  })
  const publisher = await User.findById(target.publishedBy, 'displayName').lean()
  return view({ ...target, isLive: true, rolledBackFrom: live?.version }, countsOf(items), publisher?.displayName)
}

// What the Publish screen shows: what changed, whether it may go out, and what the app would get.
export async function pendingChanges(actor, now = new Date()) {
  // A read-only account only looks, so it does not turn sightings into records.
  if (actor.accessLevel !== 'read_only') await promoteSettledSightings(actor, now)

  const live = await liveRelease()
  const liveItems = await itemsOf(live)
  const published = inLive(liveItems)
  const [approvedPlants, approvedRecords, removed, openPlants, openRecords, highest] = await Promise.all([
    Plant.find({ status: 'approved' }).lean(),
    Record.find({ status: 'approved', removedAt: null }).lean(),
    Record.find({ removedAt: { $ne: null } }).lean(),
    idsStillUndoable('plant', now),
    idsStillUndoable('record', now),
    highestVersion(),
  ])
  const chosen = {
    plants: approvedPlants.filter(plant => !openPlants.has(String(plant._id))),
    records: approvedRecords.filter(record => !openRecords.has(String(record._id))),
    removals: removed.filter(record => published.has(keyOf('record', record._id))),
  }

  const change = (type, doc, kind) => ({
    type,
    id: String(doc._id),
    name: labels[type](doc),
    change: kind ?? (published.has(keyOf(type, doc._id)) ? 'updated' : 'new'),
  })
  const changes = [
    ...chosen.plants.map(plant => change('plant', plant)),
    ...chosen.records.map(record => change('record', record)),
    ...chosen.removals.map(record => change('record', record, 'removed')),
  ]

  let suggestedVersion = '1.0.0'
  if (highest) {
    const [major, minor, patch] = highest.split('.').map(Number)
    // Catalog changes are a bigger step than map records.
    suggestedVersion = chosen.plants.length ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`
  }

  const next = await assemble(liveItems, chosen)
  return {
    live: live && { version: live.version, publishedAt: live.publishedAt },
    suggestedVersion,
    changes,
    checks: releaseChecks(chosen, next),
    counts: countsOf(next.items),
  }
}

async function describeReleases(releases) {
  const [counted, publishers] = await Promise.all([
    ReleaseItem.aggregate([
      { $match: { releaseId: { $in: releases.map(release => release._id) } } },
      { $group: { _id: { releaseId: '$releaseId', itemType: '$itemType' }, total: { $sum: 1 } } },
    ]),
    User.find({ _id: { $in: releases.map(release => release.publishedBy) } }, 'displayName').lean(),
  ])
  const names = new Map(publishers.map(user => [String(user._id), user.displayName]))
  return releases.map(release => {
    const total = type => counted.find(row =>
      row._id.releaseId.equals(release._id) && row._id.itemType === type)?.total ?? 0
    const counts = { plants: total('plant'), records: total('record'), sources: total('source'), warnings: total('setting') }
    return view(release, counts, names.get(String(release.publishedBy)))
  })
}

export async function listReleases({ page, limit }) {
  const [releases, total] = await Promise.all([
    Release.find(WENT_LIVE).sort({ publishedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Release.countDocuments(WENT_LIVE),
  ])
  return { data: await describeReleases(releases), meta: { page, limit, total } }
}

export async function getRelease(version) {
  const release = await Release.findOne({ version, ...WENT_LIVE }).lean()
  if (!release) throw notFound()
  const [summary] = await describeReleases([release])
  const items = await ReleaseItem.find({ releaseId: release._id, itemType: { $in: ['plant', 'record'] } }).lean()
  return {
    ...summary,
    items: items.map(item => ({
      type: item.itemType, id: String(item.sourceEntityId), name: nameOf(item.itemType, item.snapshot),
    })),
  }
}
