import { AuditLog, Record, Review, Sighting } from '../../models/index.js'
import { promoteSettledSightings, transition, undoDecision } from '../../services/workflow.service.js'
import { createUser } from '../setup/auth.js'
import { disconnectDb, newId } from '../setup/db.js'
import { REASON, YES, freshWorkflowDb, makePlant, makeSighting, makeStaff } from '../setup/workflow.js'

const THREE = [true, true, true]
const NOW = new Date('2026-12-24T01:00:00Z')
const later = ms => new Date(NOW.getTime() + ms)

let admin
let verifier

beforeAll(async () => {
  await freshWorkflowDb()
  ;({ admin, verifier } = await makeStaff())
})
afterAll(disconnectDb)
// Promotion looks at every sighting, so each test starts without the last one's.
afterEach(() => Sighting.deleteMany({}))

const step = (sighting, action, actor, extra = {}) =>
  transition({ type: 'sighting', id: String(sighting._id), action, actor, now: NOW, ...extra })
const read = sighting => Sighting.findById(sighting._id)
const undo = (reviewId, ms = 1000, actor = verifier) => undoDecision({ actor, reviewId, now: later(ms) })
const waiting = fields => makeSighting({ status: 'in_verifier_review', ...fields })

describe('triage by the Admin', () => {
  test('hands a sighting to the Verifier after four checks', async () => {
    const sighting = await makeSighting()

    await expect(step(sighting, 'triage_approve', admin, { checks: THREE }))
      .rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await step(sighting, 'triage_approve', admin, { checks: YES })

    expect((await read(sighting)).status).toBe('in_verifier_review')
  })

  test('needs the sighting to be matched to a catalog plant first', async () => {
    const sighting = await makeSighting({ matchedPlantId: undefined })

    const error = await step(sighting, 'triage_approve', admin, { checks: YES }).catch(caught => caught)

    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' })
    expect(error.details[0].field).toBe('matchedPlantId')
  })

  test.each([
    ['triage_return', 'returned'],
    ['triage_reject', 'rejected'],
  ])('keeps the note on %s, and the sighting stays valid', async (action, status) => {
    const sighting = await makeSighting()

    await expect(step(sighting, action, admin, { reason: 'Blurry' })).rejects.toMatchObject({ status: 400 })
    await step(sighting, action, admin, { reason: REASON })

    const saved = await read(sighting)
    expect(saved).toMatchObject({ status, triageNote: REASON })
    expect(saved.rejectionReason).toBeUndefined() // The submitter is not told.
    await expect(saved.validate()).resolves.toBeUndefined()
  })

  test('can return or reject a returned sighting, but not approve it', async () => {
    const sighting = await makeSighting({ status: 'returned' })

    await expect(step(sighting, 'triage_approve', admin, { checks: YES }))
      .rejects.toMatchObject({ code: 'INVALID_TRANSITION' })
    await step(sighting, 'triage_reject', admin, { reason: REASON })

    expect((await read(sighting)).status).toBe('rejected')
  })
})

describe('the Verifier decision', () => {
  test('approves after three checks', async () => {
    const sighting = await waiting()

    await expect(step(sighting, 'approve', verifier, { checks: [true, true, false] }))
      .rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    const result = await step(sighting, 'approve', verifier, { checks: THREE })

    expect(result).toMatchObject({ status: 'approved', undoUntil: later(10_000) })
  })

  test('can keep a sighting unverified without checks or a reason', async () => {
    const sighting = await waiting()

    await step(sighting, 'keep_unverified', verifier)

    expect((await read(sighting)).status).toBe('kept_unverified')
  })

  test('rejects with a reason the submitter can read', async () => {
    const sighting = await waiting()

    await expect(step(sighting, 'reject', verifier)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await step(sighting, 'reject', verifier, { reason: 'Not this plant.' })

    expect(await read(sighting)).toMatchObject({
      status: 'rejected', rejectionReason: 'Not this plant.', rejectedByRole: 'admin',
    })
  })
})

describe('promotion to a distribution record', () => {
  const approve = async fields => {
    const sighting = await waiting(fields)
    await step(sighting, 'approve', verifier, { checks: THREE })
    return sighting
  }

  test('waits until the decision can no longer be undone', async () => {
    const sighting = await approve()

    expect(await promoteSettledSightings(admin, later(11_000))).toBe(0)
    expect((await read(sighting)).promotedRecordId).toBeUndefined()
  })

  test('creates one approved record with the point and photo, and nothing about who sent it', async () => {
    const sighting = await approve()

    expect(await promoteSettledSightings(admin, later(13_000))).toBe(1)
    expect(await promoteSettledSightings(admin, later(14_000))).toBe(0)

    const { promotedRecordId } = await read(sighting)
    const record = (await Record.findById(promotedRecordId)).toObject()
    expect(record).toMatchObject({
      status: 'approved',
      verificationFlag: 'verified',
      sourceType: 'Sighting',
      sourceLabel: 'Community sighting',
      observationYear: 2026,
      confidence: 'medium',
      plantId: sighting.matchedPlantId,
      provinceId: sighting.provinceId,
      imageFileId: sighting.imageFileId,
      thumbFileId: sighting.thumbFileId,
    })
    expect(record.location.coordinates).toEqual([120.5, 14.5])
    expect(JSON.stringify(record)).not.toContain(String(sighting.userId))
    expect(JSON.stringify(record)).not.toContain('User 0142')
    expect(await AuditLog.countDocuments({ action: 'sighting.promote', targetId: sighting._id })).toBe(1)
  })

  test('creates one record when two publishes run together', async () => {
    const sighting = await approve()
    const before = await Record.countDocuments()

    const counts = await Promise.all([promoteSettledSightings(admin, later(13_000)), promoteSettledSightings(admin, later(13_000))])

    expect(counts[0] + counts[1]).toBe(1)
    expect(await Record.countDocuments()).toBe(before + 1)
    expect((await read(sighting)).promotedRecordId).toBeDefined()
  })

  test('does not happen for a sighting that was kept unverified', async () => {
    const sighting = await waiting()
    await step(sighting, 'keep_unverified', verifier)

    expect(await promoteSettledSightings(admin, later(60_000))).toBe(0)
  })
})

describe('undoing a Verifier decision', () => {
  test('restores the previous status and logs it', async () => {
    const sighting = await waiting()
    const { reviewId } = await step(sighting, 'reject', verifier, { reason: 'Not this plant.' })

    const result = await undo(reviewId)

    expect(result).toMatchObject({ type: 'sighting', status: 'in_verifier_review' })
    const saved = await read(sighting)
    expect(saved.status).toBe('in_verifier_review')
    expect(saved.rejectionReason).toBeUndefined()
    expect(saved.rejectedByRole).toBeUndefined()
    expect((await Review.findById(reviewId)).undoneAt).toEqual(later(1000))
    const actions = (await AuditLog.find({ targetId: sighting._id }).sort({ _id: 1 })).map(log => log.action)
    expect(actions).toEqual(['sighting.reject', 'sighting.undo'])
  })

  test('works for a catalog entry and puts its waiting time back', async () => {
    const entered = new Date('2026-12-20T00:00:00Z')
    const plant = await makePlant({ status: 'in_verifier_review', stageEnteredAt: entered })
    const { reviewId } = await transition({
      type: 'plant', id: String(plant._id), action: 'approve', actor: verifier, checks: YES, now: NOW,
    })

    await undo(reviewId)

    expect(await plant.constructor.findById(plant._id))
      .toMatchObject({ status: 'in_verifier_review', stageEnteredAt: entered })
  })

  test('allows two seconds for a slow network, and no more', async () => {
    const first = await step(await waiting(), 'keep_unverified', verifier)
    const second = await step(await waiting(), 'keep_unverified', verifier)

    await expect(undo(first.reviewId, 11_500)).resolves.toMatchObject({ status: 'in_verifier_review' })
    await expect(undo(second.reviewId, 12_500)).rejects.toMatchObject({ status: 409, code: 'UNDO_EXPIRED' })
  })

  test('can only be done once', async () => {
    const { reviewId } = await step(await waiting(), 'keep_unverified', verifier)
    await undo(reviewId)

    await expect(undo(reviewId, 2000)).rejects.toMatchObject({ status: 409 })
  })

  test('belongs to the Verifier who decided', async () => {
    const other = await createUser({ role: 'admin' })
    const { reviewId } = await step(await waiting(), 'keep_unverified', verifier)

    await expect(undo(reviewId, 1000, other)).rejects.toMatchObject({ status: 404 })
  })

  test('does not apply to an Admin step, which has no undo window', async () => {
    const sighting = await makeSighting()
    const { reviewId, undoUntil } = await step(sighting, 'triage_approve', admin, { checks: YES })

    expect(undoUntil).toBeUndefined()
    await expect(undo(reviewId, 1000, admin)).rejects.toMatchObject({ status: 403 })
  })

  test('is refused once someone has acted on the item again', async () => {
    const plant = await makePlant({ status: 'in_verifier_review' })
    const act = (action, actor, extra) =>
      transition({ type: 'plant', id: String(plant._id), action, actor, now: NOW, ...extra })
    const { reviewId } = await act('request_changes', verifier, { reason: REASON })
    await act('resubmit', admin)

    await expect(undo(reviewId)).rejects.toMatchObject({ status: 409 })
  })

  test.each([[String(newId())], ['not-an-id']])('answers 404 for the review id %s', async reviewId => {
    await expect(undo(reviewId)).rejects.toMatchObject({ status: 404 })
  })
})
