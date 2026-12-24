import { AppSetting, AuditLog, Plant, Record, Release, ReleaseItem, Source } from '../../models/index.js'
import { findFile, saveImage } from '../../services/media.service.js'
import {
  getRelease, listReleases, pendingChanges, publishRelease, rollbackRelease,
} from '../../services/release.service.js'
import { transition, undoDecision } from '../../services/workflow.service.js'
import { createUser } from '../setup/auth.js'
import { disconnectDb, newId } from '../setup/db.js'
import { png } from '../setup/images.js'
import {
  YES, freshWorkflowDb, makePlant, makeRecord, makeSighting, makeSource, makeStaff,
} from '../setup/workflow.js'

let admin
let verifier

beforeEach(async () => {
  await freshWorkflowDb()
  ;({ admin, verifier } = await makeStaff())
})
afterAll(disconnectDb)

const approved = fields => makePlant({ status: 'approved', ...fields })
const approvedRecord = async (plant, fields) =>
  makeRecord({ status: 'approved', plantId: plant._id, ...fields })
const pick = (...docs) => docs.map(doc => ({ type: doc.constructor.modelName.toLowerCase(), id: String(doc._id) }))
const publish = (version, items, fields = {}) =>
  publishRelease({ actor: admin, version, changelog: `Release ${version}`, items, ...fields })
const statusOf = async doc => (await doc.constructor.findById(doc._id)).status
const liveVersion = async () => (await Release.findOne({ isLive: true }))?.version
const itemsOf = async (version, itemType) => {
  const release = await Release.findOne({ version })
  return ReleaseItem.find({ releaseId: release._id, ...(itemType && { itemType }) }).lean()
}
const heldIds = async (version, type) => (await itemsOf(version, type)).map(item => String(item.sourceEntityId)).sort()
const ids = (...docs) => docs.map(doc => String(doc._id)).sort()
const picture = () => png().then(bytes => saveImage(bytes, { ownerType: 'plant', ownerId: newId(), uploadedBy: admin._id }))
const visibility = async id => (await findFile(id)).metadata.visibility
const nothingPublished = async () => {
  expect(await Release.countDocuments()).toBe(0)
  expect(await ReleaseItem.countDocuments()).toBe(0)
}
const failedCheck = key => ({
  details: expect.arrayContaining([expect.objectContaining({ field: key })]),
})

describe('publishing', () => {
  test('copies the chosen items, their sources, and makes it the live version', async () => {
    const plant = await approved()
    const record = await approvedRecord(plant)

    const release = await publish('1.0.0', pick(plant, record))

    expect(release).toMatchObject({ version: '1.0.0', isLive: true, counts: { plants: 1, records: 1, sources: 1 } })
    expect(await liveVersion()).toBe('1.0.0')
    expect([await statusOf(plant), await statusOf(record)]).toEqual(['published', 'published'])
    const [saved] = await itemsOf('1.0.0', 'record')
    expect(saved.snapshot).toMatchObject({
      plantSlug: plant.slug,
      provinceCode: 'PH-AAA',
      location: { type: 'Point', coordinates: [120.5, 14.5] },
    })
    const entry = await AuditLog.findOne({ action: 'release.publish' })
    expect(entry).toMatchObject({ actorName: 'Admin Person', metadata: { version: '1.0.0' } })
  })

  test('copies nothing about people, drafts or review notes', async () => {
    const plant = await approved({ assignedVerifierId: verifier._id, versionNote: 'Internal note' })
    const source = await makeSource({ createdBy: admin._id, problemNote: 'Old worry', checkStatus: 'checked' })
    await Plant.updateOne({ _id: plant._id }, { $push: { sourceLinks: { section: 'care', sourceId: source._id } } })

    await publish('1.0.0', pick(plant))

    const json = JSON.stringify((await itemsOf('1.0.0')).map(item => item.snapshot))
    for (const hidden of ['Internal note', 'Old worry', String(verifier._id), String(admin._id), 'status']) {
      expect(json).not.toContain(hidden)
    }
  })

  test('drops the preparation notes of a toxic plant even if the draft has some', async () => {
    const source = await makeSource()
    const links = ['basic', 'overview', 'safety'].map(section => ({ section, sourceId: source._id }))
    const plant = await approved({
      isToxic: true, toxicParts: ['Seed'], toxicWarningText: 'Do not eat.', sourceLinks: links,
    })
    await Plant.collection.updateOne({ _id: plant._id }, { $set: { preparationNotes: 'Boil the leaves.' } })

    await expect(publish('1.0.0', pick(plant))).rejects.toMatchObject(failedCheck('complete'))

    await Plant.collection.updateOne({ _id: plant._id }, { $unset: { preparationNotes: 1 } })
    await publish('1.0.0', pick(plant))
    expect((await itemsOf('1.0.0', 'plant'))[0].snapshot).not.toHaveProperty('preparationNotes')
  })

  test('makes the pictures it shows public, and no others', async () => {
    const shown = await picture()
    const draft = await picture()
    const plant = await approved(shown)
    await makePlant(draft)
    expect(await visibility(shown.imageFileId)).toBe('restricted')

    await publish('1.0.0', pick(plant))

    expect(await visibility(shown.imageFileId)).toBe('public')
    expect(await visibility(shown.thumbFileId)).toBe('public')
    expect(await visibility(draft.imageFileId)).toBe('restricted')
  })

  test('keeps untouched items in the next version, and edits wait until they are chosen', async () => {
    const first = await approved({ summary: 'The first summary.' })
    await publish('1.0.0', pick(first))
    await Plant.updateOne({ _id: first._id }, { summary: 'An edited summary.', status: 'draft' })
    const second = await approved()

    await publish('1.1.0', pick(second))

    expect(await heldIds('1.1.0', 'plant')).toEqual(ids(first, second))
    const held = (await itemsOf('1.1.0', 'plant')).find(item => item.sourceEntityId.equals(first._id))
    expect(held.snapshot.summary).toBe('The first summary.')
    expect(await heldIds('1.0.0', 'plant')).toEqual(ids(first))
  })

  test('leaves a removed record out of the next version and keeps it in the old one', async () => {
    const plant = await approved()
    const record = await approvedRecord(plant)
    await publish('1.0.0', pick(plant, record))
    await Record.updateOne({ _id: record._id }, { removedAt: new Date() })

    expect((await pendingChanges(admin)).changes).toEqual([
      expect.objectContaining({ type: 'record', id: String(record._id), change: 'removed' }),
    ])
    await publish('1.0.1', pick(record))

    expect(await heldIds('1.0.1', 'record')).toEqual([])
    expect(await heldIds('1.0.0', 'record')).toEqual(ids(record))
  })

  test.each(['1.0', 'v1.0.0', '01.0.0', '1.0.0-beta', ''])('refuses the version "%s"', async version => {
    const plant = await approved()

    await expect(publish(version, pick(plant))).rejects.toMatchObject({ status: 400 })
    await nothingPublished()
  })

  test.each(['1.2.0', '1.1.9', '0.9.0'])('refuses %s after 1.2.0', async version => {
    await publish('1.2.0', pick(await approved()))

    await expect(publish(version, pick(await approved()))).rejects.toMatchObject({ status: 409, code: 'CONFLICT' })
    expect(await Release.countDocuments()).toBe(1)
  })

  test('compares versions by number, not as text', async () => {
    await publish('1.9.0', pick(await approved()))

    await expect(publish('1.10.0', pick(await approved()))).resolves.toMatchObject({ version: '1.10.0' })
  })

  test.each(['', '   ', 'x'.repeat(501)])('needs a changelog of 1 to 500 characters', async changelog => {
    const plant = await approved()

    await expect(publish('1.0.0', pick(plant), { changelog })).rejects.toMatchObject({ status: 400 })
  })

  test('refuses an empty selection when nothing else changed', async () => {
    await expect(publish('1.0.0', [])).rejects.toMatchObject({ status: 400 })
  })

  test.each(['draft', 'in_admin_review', 'in_verifier_review', 'changes_requested'])(
    'refuses an item that is %s', async status => {
      const plant = await makePlant({ status })

      await expect(publish('1.0.0', pick(plant))).rejects.toMatchObject({ status: 400 })
      await nothingPublished()
    })

  test('waits while the Verifier can still undo the approval', async () => {
    const plant = await makePlant({ status: 'in_verifier_review' })
    const { reviewId } = await transition({ type: 'plant', id: String(plant._id), action: 'approve', actor: verifier, checks: [true, true, true, true] })

    expect((await pendingChanges(admin)).changes).toEqual([])
    await expect(publish('1.0.0', pick(plant))).rejects.toMatchObject({ status: 400 })

    await undoDecision({ actor: verifier, reviewId })
    expect(await statusOf(plant)).toBe('in_verifier_review')
  })

  test('refuses an entry that is no longer complete', async () => {
    const plant = await approved()
    await Plant.updateOne({ _id: plant._id }, { habitat: '' })

    await expect(publish('1.0.0', pick(plant))).rejects.toMatchObject(failedCheck('complete'))
    await nothingPublished()
  })

  test('refuses a record whose plant is not in the version', async () => {
    const plant = await approved()
    const record = await approvedRecord(plant)

    await expect(publish('1.0.0', pick(record))).rejects.toMatchObject(failedCheck('complete'))
    await nothingPublished()
  })

  test('is blocked by a problem source, on a chosen or a carried item', async () => {
    const source = await makeSource()
    const links = [{ section: 'basic', sourceId: source._id }, { section: 'overview', sourceId: source._id }]
    const plant = await approved({ sourceLinks: links })
    await publish('1.0.0', pick(plant))
    await Source.updateOne({ _id: source._id }, { checkStatus: 'problem_found', problemNote: 'Retracted' })

    await expect(publish('1.1.0', pick(await approved())))
      .rejects.toMatchObject({ status: 409, code: 'SOURCE_PROBLEM' })
    await expect(publish('1.1.0', pick(await approved({ sourceLinks: links }))))
      .rejects.toMatchObject({ status: 409, code: 'SOURCE_PROBLEM' })
    expect(await liveVersion()).toBe('1.0.0')
  })

  test.each([
    ['a Verifier', { role: 'admin' }, 'FORBIDDEN'],
    ['a read-only Admin', { role: 'super_admin', accessLevel: 'read_only' }, 'READ_ONLY_ACCESS'],
  ])('is refused to %s', async (_who, fields, code) => {
    const actor = await createUser(fields)

    await expect(publish('1.0.0', pick(await approved()), { actor })).rejects.toMatchObject({ status: 403, code })
  })

  test('lets only one of two publishes at the same moment win', async () => {
    await publish('1.0.0', pick(await approved()))
    const [a, b] = [await approved(), await approved()]

    const results = await Promise.allSettled([publish('1.1.0', pick(a)), publish('1.2.0', pick(b))])

    expect(results.map(result => result.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await Release.countDocuments({ isLive: true })).toBe(1)
    expect(await Release.countDocuments()).toBe(2)
    const winner = await liveVersion()
    expect(await heldIds(winner, 'plant')).toHaveLength(2)
  })
})

describe('what waits to be published', () => {
  test('lists new and updated items with the checks and a suggested version', async () => {
    const plant = await approved()
    expect(await pendingChanges(admin)).toMatchObject({
      live: null,
      suggestedVersion: '1.0.0',
      changes: [{ type: 'plant', id: String(plant._id), change: 'new', name: plant.tagalogName }],
      counts: { plants: 1, records: 0 },
    })
    await publish('1.0.0', pick(plant))
    await Plant.updateOne({ _id: plant._id }, { summary: 'Edited.', status: 'approved' })
    const source = await makeSource({ checkStatus: 'problem_found' })
    await approvedRecord(plant, { sourceId: source._id })

    const pending = await pendingChanges(admin)

    expect(pending.live).toMatchObject({ version: '1.0.0' })
    expect(pending.suggestedVersion).toBe('1.1.0')
    expect(pending.changes.map(change => change.change).sort()).toEqual(['new', 'updated'])
    expect(pending.checks.map(check => [check.key, check.passed])).toEqual([
      ['complete', true], ['sources_linked', true], ['toxic_warned', true], ['sources_sound', false],
    ])
    expect(pending.counts).toMatchObject({ plants: 1, records: 1 })
  })

  test('suggests a patch version when only records change', async () => {
    const plant = await approved()
    await publish('1.2.0', pick(plant))
    await approvedRecord(plant)

    expect((await pendingChanges(admin)).suggestedVersion).toBe('1.2.1')
  })

  test('turns a settled crowd sighting into a record first', async () => {
    const sighting = await makeSighting({ status: 'approved' })

    const { changes } = await pendingChanges(admin)

    const record = await Record.findOne({ sourceType: 'Sighting' })
    expect(changes).toContainEqual(expect.objectContaining({ type: 'record', id: String(record._id) }))
    expect(sighting.submitterCode).toBe('User 0142')
    expect(JSON.stringify(changes)).not.toContain('0142')
  })

  test('does not write anything for a read-only Admin', async () => {
    await makeSighting({ status: 'approved' })

    await pendingChanges(await createUser({ role: 'super_admin', accessLevel: 'read_only' }))

    expect(await Record.countDocuments()).toBe(0)
  })
})

describe('rolling back', () => {
  const reason = 'The new entry has the wrong photo.'
  const rollback = (version, fields = {}) => rollbackRelease({ actor: admin, version, reason, ...fields })

  async function twoVersions() {
    const [kept, added] = [await picture(), await picture()]
    const first = await approved(kept)
    await publish('1.0.0', pick(first))
    const second = await approved(added)
    await publish('1.1.0', pick(second))
    return { first, second, kept, added }
  }

  test('makes the old version live, hides newer pictures and returns newer items to draft', async () => {
    const { first, second, kept, added } = await twoVersions()

    const release = await rollback('1.0.0')

    expect(release).toMatchObject({ version: '1.0.0', isLive: true, rolledBackFrom: '1.1.0' })
    expect(await liveVersion()).toBe('1.0.0')
    expect(await Release.countDocuments()).toBe(2)
    expect([await statusOf(first), await statusOf(second)]).toEqual(['published', 'draft'])
    expect(await visibility(kept.imageFileId)).toBe('public')
    expect(await visibility(added.imageFileId)).toBe('restricted')
    const entry = await AuditLog.findOne({ action: 'release.rollback' })
    expect(entry.metadata).toMatchObject({ from: '1.1.0', to: '1.0.0', reason })
  })

  test('returns an item that changed after the restored version to draft, keeping its content', async () => {
    const plant = await approved({ summary: 'First.' })
    await publish('1.0.0', pick(plant))
    await Plant.updateOne({ _id: plant._id }, { summary: 'Second.', status: 'approved' })
    await publish('1.1.0', pick(plant))

    await rollback('1.0.0')

    expect(await Plant.findById(plant._id)).toMatchObject({ status: 'draft', summary: 'Second.' })
  })

  test('numbers the next version above every earlier one, built from the restored one', async () => {
    const { first } = await twoVersions()
    await rollback('1.0.0')
    const third = await approved()

    await expect(publish('1.0.1', pick(third))).rejects.toMatchObject({ code: 'CONFLICT' })
    await publish('1.2.0', pick(third))

    expect(await heldIds('1.2.0', 'plant')).toEqual(ids(first, third))
  })

  test.each([
    ['the live version', '1.1.0', 409],
    ['a version that does not exist', '0.5.0', 404],
  ])('refuses %s', async (_what, version, status) => {
    await twoVersions()

    await expect(rollback(version)).rejects.toMatchObject({ status })
    expect(await liveVersion()).toBe('1.1.0')
  })

  test('refuses to move forward again after a rollback', async () => {
    await twoVersions()
    await rollback('1.0.0')

    await expect(rollback('1.1.0')).rejects.toMatchObject({ status: 409 })
  })

  test.each(['', 'Too short', 'x'.repeat(501)])('needs a reason of 10 to 500 characters', async bad => {
    await twoVersions()

    await expect(rollback('1.0.0', { reason: bad })).rejects.toMatchObject({ status: 400 })
  })

  test('is refused to a Verifier', async () => {
    await twoVersions()

    await expect(rollback('1.0.0', { actor: verifier })).rejects.toMatchObject({ status: 403 })
  })
})

describe('after a publish that was cut off', () => {
  test('will not build from nothing when no version is live, and lets one be restored', async () => {
    const plant = await approved()
    await publish('1.0.0', pick(plant))
    await Release.updateOne({ version: '1.0.0' }, { isLive: false })

    await expect(publish('1.1.0', pick(await approved()))).rejects.toMatchObject({ status: 409 })
    await rollbackRelease({ actor: admin, version: '1.0.0', reason: 'No version was live.' })

    expect(await liveVersion()).toBe('1.0.0')
  })

  test('never lists or restores a version that did not go live', async () => {
    await publish('1.0.0', pick(await approved()))
    await Release.create({ version: '1.1.0', changelog: 'Half written', publishedBy: admin._id, publishedAt: null })
    await publish('1.2.0', pick(await approved()))

    expect((await listReleases({ page: 1, limit: 20 })).data.map(release => release.version)).toEqual(['1.2.0', '1.0.0'])
    await expect(getRelease('1.1.0')).rejects.toMatchObject({ status: 404 })
    await expect(rollbackRelease({ actor: admin, version: '1.1.0', reason: 'It was never live.' }))
      .rejects.toMatchObject({ status: 404 })
  })
})

test('publishes changed warning texts even with no item chosen', async () => {
  await publish('1.0.0', pick(await approved()))
  await AppSetting.create({ key: 'general', title: 'Ask a doctor', type: 'general' })

  await publish('1.0.1', [])

  expect((await itemsOf('1.0.1', 'setting'))[0].snapshot.title).toBe('Ask a doctor')
  expect(await itemsOf('1.0.1', 'plant')).toHaveLength(1)
})

describe('version history', () => {
  test('lists versions newest first and shows what one holds', async () => {
    const plant = await approved()
    await publish('1.0.0', pick(plant))
    await publish('1.1.0', pick(await approved()))

    const list = await listReleases({ page: 1, limit: 20 })

    expect(list.meta).toEqual({ page: 1, limit: 20, total: 2 })
    expect(list.data.map(release => [release.version, release.isLive])).toEqual([['1.1.0', true], ['1.0.0', false]])
    expect(list.data[0]).toMatchObject({ publishedBy: { name: 'Admin Person' }, counts: { plants: 2 } })
    const old = await getRelease('1.0.0')
    expect(old.items).toContainEqual({ type: 'plant', id: String(plant._id), name: plant.tagalogName })
    await expect(getRelease('9.9.9')).rejects.toMatchObject({ status: 404 })
  })
})
