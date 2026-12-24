import { AuditLog, Comment, Plant, Record, Review } from '../../models/index.js'
import { transition } from '../../services/workflow.service.js'
import { disconnectDb, newId } from '../setup/db.js'
import {
  REASON, YES, freshWorkflowDb, makePlant, makeRecord, makeSource, makeStaff,
} from '../setup/workflow.js'

let admin
let verifier

beforeAll(async () => {
  await freshWorkflowDb()
  ;({ admin, verifier } = await makeStaff())
})
afterAll(disconnectDb)

const run = (type, doc, action, actor, extra = {}) =>
  transition({ type, id: String(doc._id), action, actor, ...extra })
const plantStep = (doc, action, actor, extra) => run('plant', doc, action, actor, extra)
const statusOf = async doc => (await doc.constructor.findById(doc._id)).status

const inAdminReview = () => makePlant({ status: 'in_admin_review' })
const inVerifierReview = () => makePlant({ status: 'in_verifier_review' })

describe('a catalog entry', () => {
  test('moves from draft to Verifier approval, leaving a review and a log for each step', async () => {
    const plant = await makePlant()

    await plantStep(plant, 'submit', admin)
    expect(await statusOf(plant)).toBe('in_admin_review')
    await plantStep(plant, 'send_to_verifier', admin, { checks: YES })
    const result = await plantStep(plant, 'approve', verifier, { checks: YES, comment: 'Looks right.' })

    const saved = await Plant.findById(plant._id)
    expect(result).toMatchObject({ id: String(plant._id), status: 'approved' })
    expect(saved.status).toBe('approved') // Approval does not publish.
    expect(saved.completeness).toBe(100)
    expect(saved.submittedAt).toBeInstanceOf(Date)
    expect(saved.stageEnteredAt).toBeInstanceOf(Date)

    const reviews = await Review.find({ targetId: plant._id }).sort({ _id: 1 })
    expect(reviews.map(review => [review.decision, review.reviewerRole, review.previousStatus])).toEqual([
      ['submitted', 'super_admin', 'draft'],
      ['approved', 'super_admin', 'in_admin_review'],
      ['approved', 'admin', 'in_verifier_review'],
    ])
    expect([...reviews[2].checklist]).toEqual(YES)

    const logs = await AuditLog.find({ targetId: plant._id }).sort({ _id: 1 })
    expect(logs.map(log => log.action)).toEqual(['plant.submit', 'plant.send_to_verifier', 'plant.approve'])
    expect(logs[2]).toMatchObject({ actorName: 'Verifier Person', actorRole: 'admin', targetType: 'plant' })
    expect(logs[2].summary).toContain(plant.tagalogName)
    // Nothing is stored for what a step did not have.
    expect(logs[0].metadata).toEqual({ from: 'draft', to: 'in_admin_review' })
    expect(logs[2].metadata).toMatchObject({
      from: 'in_verifier_review', to: 'approved', note: 'Looks right.', checks: YES,
    })
    const [comment] = await Comment.find({ targetId: plant._id })
    expect(comment).toMatchObject({ body: 'Looks right.', authorRole: 'admin', targetType: 'plant' })
  })

  test('cannot be submitted until it is complete, and says what is missing', async () => {
    const plant = await Plant.create({ slug: 'unfinished', englishName: 'Unfinished' })

    const error = await plantStep(plant, 'submit', admin).catch(caught => caught)

    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' })
    expect(error.details.map(detail => detail.field).sort())
      .toEqual(['isToxic', 'names', 'overview', 'sourceLinks', 'summary'])
    expect(await statusOf(plant)).toBe('draft')
    expect(await Review.countDocuments({ targetId: plant._id })).toBe(0)
    expect(await AuditLog.countDocuments({ targetId: plant._id })).toBe(0)
  })

  test('needs toxic parts, a safety source and warning text when it is toxic', async () => {
    const plant = await makePlant({ isToxic: true })

    const error = await plantStep(plant, 'submit', admin).catch(caught => caught)
    expect(error.details.map(detail => detail.field).sort()).toEqual(['safetySource', 'toxicParts', 'toxicWarningText'])

    const safety = await makeSource()
    plant.toxicParts = ['Seed']
    plant.toxicWarningText = 'The seeds are poisonous.'
    plant.sourceLinks.push({ section: 'safety', sourceId: safety._id })
    await plant.save()
    await expect(plantStep(plant, 'submit', admin)).resolves.toMatchObject({ status: 'in_admin_review' })
  })

  test.each([
    ['only places the plant on a map', { geographicOnly: true }],
    ['has a reported problem', { checkStatus: 'problem_found' }],
  ])('does not count a source that %s', async (_why, fields) => {
    const source = await makeSource(fields)
    const plant = await makePlant({
      sourceLinks: [{ section: 'basic', sourceId: source._id }, { section: 'overview', sourceId: source._id }],
    })

    const error = await plantStep(plant, 'submit', admin).catch(caught => caught)

    expect(error.details.map(detail => detail.field)).toEqual(['sourceLinks'])
  })

  test('is not handed to the Verifier while any linked source has a problem', async () => {
    const plant = await inAdminReview()
    const bad = await makeSource({ checkStatus: 'problem_found' })
    plant.sourceLinks.push({ section: 'uses', sourceId: bad._id })
    await plant.save()

    await expect(plantStep(plant, 'send_to_verifier', admin, { checks: YES }))
      .rejects.toMatchObject({ status: 409, code: 'SOURCE_PROBLEM' })
    expect(await statusOf(plant)).toBe('in_admin_review')
  })

  test.each([
    ['none', undefined],
    ['three', [true, true, true]],
    ['one unticked', [true, true, true, false]],
    ['words instead of ticks', ['yes', 'yes', 'yes', 'yes']],
  ])('is not approved with %s of the four checks', async (_what, checks) => {
    const plant = await inVerifierReview()

    await expect(plantStep(plant, 'approve', verifier, { checks }))
      .rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' })
    expect(await statusOf(plant)).toBe('in_verifier_review')
  })

  test.each([
    ['is missing', undefined],
    ['is under 10 characters', 'Too short'],
    ['is over 500 characters', 'x'.repeat(501)],
    ['is only spaces', ' '.repeat(20)],
  ])('is not returned when the reason %s', async (_what, reason) => {
    const plant = await inVerifierReview()

    await expect(plantStep(plant, 'request_changes', verifier, { reason }))
      .rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' })
  })

  test.each([
    ['request_changes', 'changes_requested'],
    ['reject', 'rejected'],
  ])('records %s as the Verifier decision', async (action, decision) => {
    const plant = await inVerifierReview()

    await plantStep(plant, action, verifier, { reason: REASON })

    const saved = await Plant.findById(plant._id)
    expect(saved).toMatchObject({ status: 'changes_requested', returnedByRole: 'admin' })
    expect(await Review.findOne({ targetId: plant._id })).toMatchObject({ decision, reason: REASON })
  })

  test('goes back to whoever returned it when resubmitted', async () => {
    const fromVerifier = await inVerifierReview()
    await plantStep(fromVerifier, 'request_changes', verifier, { reason: REASON })
    await plantStep(fromVerifier, 'resubmit', admin)
    expect(await statusOf(fromVerifier)).toBe('in_verifier_review')

    const fromAdmin = await inAdminReview()
    await plantStep(fromAdmin, 'return_with_notes', admin, { reason: REASON })
    await plantStep(fromAdmin, 'resubmit', admin)
    expect(await statusOf(fromAdmin)).toBe('in_admin_review')
  })

  test('is checked again when resubmitted', async () => {
    const plant = await makePlant({ status: 'changes_requested', returnedByRole: 'admin', summary: undefined })

    await expect(plantStep(plant, 'resubmit', admin)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(await statusOf(plant)).toBe('changes_requested')
  })

  test('treats an empty comment as no comment', async () => {
    const plant = await inVerifierReview()

    await plantStep(plant, 'approve', verifier, { checks: YES, comment: '  ' })

    expect(await Comment.countDocuments({ targetId: plant._id })).toBe(0)
  })

  test('is not resubmitted to the Verifier while a linked source has a problem', async () => {
    const bad = await makeSource({ checkStatus: 'problem_found' })
    const plant = await makePlant({ status: 'changes_requested', returnedByRole: 'admin' })
    plant.sourceLinks.push({ section: 'uses', sourceId: bad._id })
    await plant.save()

    await expect(plantStep(plant, 'resubmit', admin)).rejects.toMatchObject({ code: 'SOURCE_PROBLEM' })
  })

  test.each([
    ['draft', 'approve', 'verifier'],
    ['draft', 'send_to_verifier', 'admin'],
    ['draft', 'publish', 'admin'],
    ['in_verifier_review', 'publish', 'admin'],
    ['approved', 'approve', 'verifier'],
    ['draft', 'constructor', 'admin'],
  ])('cannot go from %s by %s', async (status, action, who) => {
    const plant = await makePlant({ status })

    await expect(plantStep(plant, action, who === 'admin' ? admin : verifier, { checks: YES }))
      .rejects.toMatchObject({ status: 409, code: 'INVALID_TRANSITION' })
    expect(await statusOf(plant)).toBe(status)
  })

  test('keeps each role to its own steps', async () => {
    const draft = await makePlant()
    await expect(plantStep(draft, 'submit', verifier)).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' })

    const waiting = await inVerifierReview()
    await expect(plantStep(waiting, 'approve', admin, { checks: YES })).rejects.toMatchObject({ status: 403 })
  })

  test('cannot be changed by a read-only account', async () => {
    const plant = await inVerifierReview()
    const viewer = { _id: newId(), role: 'admin', accessLevel: 'read_only', displayName: 'Viewer' }

    await expect(plantStep(plant, 'approve', viewer, { checks: YES }))
      .rejects.toMatchObject({ status: 403, code: 'READ_ONLY_ACCESS' })
  })

  test.each(['approved', 'published'])('returns to draft when an %s entry is reopened for editing', async status => {
    const plant = await makePlant({ status })

    await plantStep(plant, 'reopen', admin)

    expect(await statusOf(plant)).toBe('draft')
  })

  test.each([[String(newId())], ['not-an-id']])('answers 404 for the id %s', async id => {
    await expect(transition({ type: 'plant', id, action: 'submit', actor: admin }))
      .rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' })
  })

  test('takes only one of two decisions made at the same moment', async () => {
    const plant = await inVerifierReview()

    const results = await Promise.allSettled([
      plantStep(plant, 'approve', verifier, { checks: YES }),
      plantStep(plant, 'request_changes', verifier, { reason: REASON }),
    ])

    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1)
    expect(results.find(result => result.status === 'rejected').reason).toMatchObject({ status: 409 })
    expect(await Review.countDocuments({ targetId: plant._id })).toBe(1)
    expect(await AuditLog.countDocuments({ targetId: plant._id })).toBe(1)
  })
})

describe('a distribution record', () => {
  const recordStep = (doc, action, actor, extra) => run('record', doc, action, actor, extra)

  test('goes through both reviews, and a flag sends it back', async () => {
    const record = await makeRecord()

    await recordStep(record, 'submit', admin)
    await recordStep(record, 'send_to_verifier', admin, { checks: YES })
    await recordStep(record, 'flag', verifier, { reason: REASON })

    expect(await Record.findById(record._id)).toMatchObject({ status: 'changes_requested', returnedByRole: 'admin' })
    expect(await Review.findOne({ targetId: record._id, reviewerRole: 'admin' })).toMatchObject({ decision: 'flagged' })
  })

  test('needs a source label, year and confidence before it is submitted', async () => {
    const record = await makeRecord({ observationYear: undefined, confidence: undefined })
    await Record.collection.updateOne({ _id: record._id }, { $unset: { sourceLabel: '' } })

    const error = await recordStep(record, 'submit', admin).catch(caught => caught)

    expect(error.details.map(detail => detail.field).sort()).toEqual(['confidence', 'observationYear', 'sourceLabel'])
  })

  test('is not handed to the Verifier while its source has a problem', async () => {
    const source = await makeSource({ checkStatus: 'problem_found' })
    const record = await makeRecord({ status: 'in_admin_review', sourceId: source._id })

    await expect(recordStep(record, 'send_to_verifier', admin, { checks: YES }))
      .rejects.toMatchObject({ code: 'SOURCE_PROBLEM' })
  })

  test('cannot be worked on once removed', async () => {
    const record = await makeRecord({ removedAt: new Date() })

    await expect(recordStep(record, 'submit', admin)).rejects.toMatchObject({ status: 404 })
  })
})
