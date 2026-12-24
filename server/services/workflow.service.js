// The review states, and who may move an item between them. Nothing else sets a status.
// The local database is a single server, so a change is not wrapped in a transaction: everything
// is checked first, the status moves in one guarded write, then the review and log are added.
import mongoose from 'mongoose'
import { AppError } from '../middleware/error.middleware.js'
import { Comment, NameIssue, Notification, Plant, Record, Review, Sighting, Source } from '../models/index.js'
import { buildAuditEntry, recordAudit } from './audit.service.js'
import { catalogReadiness, recordReadiness } from './readiness.js'
import { sectionHashes } from './sections.js'

export const UNDO_WINDOW_MS = 10_000
// Allowance for a slow network between the click and the request.
const UNDO_SLACK_MS = 2000

// The screens call these the Admin and the Verifier.
const ADMIN = 'super_admin'
const VERIFIER = 'admin'

const NOTE = [10, 500]

const adminStep = fields => ({ role: ADMIN, ...fields })
const verifierStep = fields => ({ role: VERIFIER, from: ['in_verifier_review'], ...fields })

// Catalog entries and distribution records share these.
const reviewSteps = {
  submit: adminStep({ from: ['draft'], to: 'in_admin_review', decision: 'submitted', ready: true }),
  send_to_verifier: adminStep({
    from: ['in_admin_review'], to: 'in_verifier_review', decision: 'approved', checks: 4, ready: true,
  }),
  return_with_notes: adminStep({
    from: ['in_admin_review'], to: 'changes_requested', decision: 'changes_requested', reason: NOTE,
  }),
  // Back to whoever returned it.
  resubmit: adminStep({
    from: ['changes_requested'],
    to: item => (item.returnedByRole === VERIFIER ? 'in_verifier_review' : 'in_admin_review'),
    decision: 'submitted',
    ready: true,
  }),
  // Editing checked content starts the review again.
  reopen: adminStep({ from: ['approved', 'published'], to: 'draft', decision: 'reopened' }),
  approve: verifierStep({ to: 'approved', decision: 'approved', checks: 4 }),
}

const returnToAdmin = decision => verifierStep({ to: 'changes_requested', decision, reason: NOTE })

const steps = {
  plant: {
    ...reviewSteps,
    request_changes: returnToAdmin('changes_requested'),
    reject: returnToAdmin('rejected'),
  },
  record: { ...reviewSteps, flag: returnToAdmin('flagged') },
  sighting: {
    triage_approve: adminStep({
      from: ['submitted'], to: 'in_verifier_review', decision: 'approved', checks: 4, matched: true,
    }),
    // The submitter is not told about triage, so the note is kept apart from their reason.
    triage_return: adminStep({
      from: ['submitted', 'returned'], to: 'returned', decision: 'changes_requested', reason: NOTE,
      set: note => ({ triageNote: note }),
    }),
    triage_reject: adminStep({
      from: ['submitted', 'returned'], to: 'rejected', decision: 'rejected', reason: NOTE,
      set: note => ({ triageNote: note, rejectedByRole: ADMIN }),
    }),
    approve: verifierStep({ to: 'approved', decision: 'approved', checks: 3 }),
    keep_unverified: verifierStep({ to: 'kept_unverified', decision: 'kept_unverified' }),
    reject: verifierStep({
      to: 'rejected', decision: 'rejected', reason: [1, 500],
      set: note => ({ rejectionReason: note, rejectedByRole: VERIFIER }),
    }),
  },
}

const models = { plant: Plant, record: Record, sighting: Sighting, nameIssue: NameIssue }
export const labels = {
  plant: plant => plant.tagalogName || plant.englishName,
  record: record => `Record from ${record.sourceLabel ?? 'an unnamed source'}`,
  sighting: sighting => sighting.reportedPlantName,
  nameIssue: issue => issue.label,
}

const invalidTransition = () => new AppError(409, 'INVALID_TRANSITION', 'This item cannot take that step now.')
const conflict = () => new AppError(409, 'CONFLICT', 'Someone else changed this. Reload and try again.')
const notFound = () => new AppError(404, 'NOT_FOUND', 'That item does not exist.')
const invalid = details => new AppError(400, 'VALIDATION_ERROR', 'Check the fields and try again.', details)

const isId = value => /^[a-f\d]{24}$/i.test(value)

export function assertMay(actor, role) {
  if (actor.role !== role) throw new AppError(403, 'FORBIDDEN', 'Your account cannot do this.')
  if (actor.accessLevel === 'read_only') {
    throw new AppError(403, 'READ_ONLY_ACCESS', 'Your account can view this but not change it.')
  }
}

async function load(type, id) {
  const filter = { _id: id, ...(type === 'record' && { removedAt: null }) }
  const item = isId(id) ? await models[type].findOne(filter) : null
  if (!item) throw notFound()
  return item
}

function readText(value, field, [min, max]) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (text.length < min || text.length > max) {
    throw invalid([{ field, message: `Write ${min} to ${max} characters.` }])
  }
  return text
}

function assertTicked(checks, count) {
  if (Array.isArray(checks) && checks.length === count && checks.every(tick => tick === true)) return
  throw invalid([{ field: 'checks', message: `Tick all ${count} checks.` }])
}

const linkedSources = (type, item) => {
  const ids = type === 'plant' ? item.sourceLinks.map(link => link.sourceId) : [item.sourceId].filter(Boolean)
  return Source.find({ _id: { $in: ids } })
}

// Returns the plant's completeness, or nothing for a record.
async function assertReady(type, item, sources) {
  const { checks, completeness } = type === 'plant'
    ? catalogReadiness(item, sources)
    : recordReadiness(item, await Plant.exists({ _id: item.plantId }))
  const missing = checks.filter(check => !check.passed)
  if (missing.length) throw invalid(missing.map(({ field, message }) => ({ field, message })))
  return completeness
}

export async function transition({ type, id, action, actor, checks, reason, comment, now = new Date() }) {
  const step = Object.hasOwn(steps[type], action) ? steps[type][action] : null
  if (!step) throw invalidTransition()
  assertMay(actor, step.role)

  const item = await load(type, id)
  const from = item.status
  if (!step.from.includes(from)) throw invalidTransition()
  const to = typeof step.to === 'function' ? step.to(item) : step.to

  if (step.checks) assertTicked(checks, step.checks)
  const note = step.reason ? readText(reason, 'reason', step.reason) : undefined
  const hasComment = typeof comment === 'string' ? comment.trim() !== '' : comment !== undefined
  const remark = hasComment ? readText(comment, 'comment', [1, 500]) : undefined
  if (step.matched && !item.matchedPlantId) {
    throw invalid([{ field: 'matchedPlantId', message: 'Match this sighting to a catalog plant first.' }])
  }

  const changes = { status: to, ...step.set?.(note) }
  if (type !== 'sighting') {
    const sources = step.ready || to === 'in_verifier_review' ? await linkedSources(type, item) : []
    if (to === 'in_verifier_review' && sources.some(source => source.checkStatus === 'problem_found')) {
      throw new AppError(409, 'SOURCE_PROBLEM', 'A linked source has a reported problem. Fix it first.')
    }
    const completeness = step.ready ? await assertReady(type, item, sources) : undefined
    if (to === 'changes_requested') changes.returnedByRole = step.role
    changes.stageEnteredAt = now
    if (action === 'submit') changes.submittedAt = now
    if (completeness !== undefined) changes.completeness = completeness
  }

  const target = { targetType: type, targetId: item._id }
  const review = new Review({
    ...target,
    reviewerId: actor._id,
    reviewerRole: actor.role,
    decision: step.decision,
    checklist: step.checks ? checks : undefined,
    reason: note,
    previousStatus: from,
    newStatus: to,
    previousStageEnteredAt: item.stageEnteredAt,
    sections: type === 'plant' && step.role === VERIFIER ? sectionHashes(item) : undefined,
    undoUntil: step.role === VERIFIER ? new Date(now.getTime() + UNDO_WINDOW_MS) : undefined,
  })
  const entry = buildAuditEntry({
    actor,
    ...target,
    action: `${type}.${action}`,
    summary: `${labels[type](item)}: ${action.replaceAll('_', ' ')}`,
    metadata: { from, to, note: note ?? remark, checks: step.checks ? checks : undefined },
  })
  await Promise.all([review.validate(), entry.validate()])

  // Matches only if nobody has touched the item since it was checked.
  const { matchedCount } = await models[type].updateOne(
    { _id: item._id, status: from, updatedAt: item.updatedAt }, changes)
  if (!matchedCount) throw conflict()

  await review.save()
  await entry.save()
  if (remark) await Comment.create({ ...target, authorId: actor._id, authorRole: actor.role, body: remark })

  return { id: String(item._id), status: to, reviewId: String(review._id), undoUntil: review.undoUntil }
}

export async function undoDecision({ actor, reviewId, now = new Date() }) {
  assertMay(actor, VERIFIER)
  const review = isId(reviewId) ? await Review.findOne({ _id: reviewId, reviewerId: actor._id }) : null
  if (!review) throw notFound()
  if (review.undoneAt) throw conflict()
  if (!review.undoUntil || now.getTime() > review.undoUntil.getTime() + UNDO_SLACK_MS) {
    throw new AppError(409, 'UNDO_EXPIRED', 'It is too late to undo this decision.')
  }
  const { targetType, targetId } = review
  const latest = await Review.findOne({ targetType, targetId }).sort({ _id: -1 })
  if (!latest._id.equals(review._id)) throw conflict()

  const claim = await Review.updateOne({ _id: review._id, undoneAt: null }, { undoneAt: now })
  if (!claim.modifiedCount) throw conflict()

  const restored = { status: review.previousStatus }
  if (['plant', 'record'].includes(targetType)) restored.stageEnteredAt = review.previousStageEnteredAt
  if (targetType === 'sighting') restored.$unset = { rejectionReason: 1, rejectedByRole: 1 }
  if (targetType === 'nameIssue') {
    if (review.previousDecision) restored.decision = review.previousDecision
    else restored.$unset = { decision: 1 }
  }
  const { matchedCount } = await models[targetType].updateOne(
    { _id: targetId, status: review.newStatus }, restored)
  if (!matchedCount) {
    await Review.updateOne({ _id: review._id }, { $unset: { undoneAt: 1 } })
    throw conflict()
  }

  // Nobody is told about a decision that was taken back.
  await Notification.deleteMany({ reviewId: review._id, status: 'queued' })

  const item = await models[targetType].findById(targetId)
  await recordAudit({
    actor,
    targetType,
    targetId,
    action: `${targetType}.undo`,
    summary: `${labels[targetType](item)}: decision undone`,
    metadata: { from: review.newStatus, to: review.previousStatus },
  })
  return { type: targetType, id: String(targetId), status: review.previousStatus }
}

// Items whose latest Verifier decision can still be taken back, so they are not published yet.
export async function idsStillUndoable(type, now = new Date()) {
  const ids = await Review.distinct('targetId',
    { targetType: type, undoneAt: null, undoUntil: { $gte: new Date(now.getTime() - UNDO_SLACK_MS) } })
  return new Set(ids.map(String))
}

// Called by releases. A publish shows approved items; a rollback sends changed ones back.
export const markPublished = (type, ids) =>
  models[type].updateMany({ _id: { $in: ids }, status: 'approved' }, { status: 'published' })

export const returnToDraft = (type, ids, now = new Date()) =>
  models[type].updateMany({ _id: { $in: ids }, status: 'published' },
    { status: 'draft', stageEnteredAt: now })

// Turns approved sightings into distribution records once the undo window has closed.
// Releases (BE-05) call this before listing what is waiting to be published.
export async function promoteSettledSightings(actor, now = new Date()) {
  const approved = await Sighting.find({ status: 'approved', promotedRecordId: null })
  let promoted = 0

  for (const sighting of approved) {
    const target = { targetType: 'sighting', targetId: sighting._id }
    const open = await Review.exists(
      { ...target, undoneAt: null, undoUntil: { $gte: new Date(now.getTime() - UNDO_SLACK_MS) } })
    if (open) continue

    // Claim the sighting first, so two publishes cannot both make a record.
    const recordId = new mongoose.Types.ObjectId()
    const claim = await Sighting.updateOne(
      { _id: sighting._id, status: 'approved', promotedRecordId: null }, { promotedRecordId: recordId })
    if (!claim.modifiedCount) continue

    try {
      // Only what the map needs. Nothing about who sent it.
      await Record.create({
        _id: recordId,
        plantId: sighting.matchedPlantId,
        location: { type: 'Point', coordinates: [...sighting.location.coordinates] },
        provinceId: sighting.provinceId,
        imageFileId: sighting.imageFileId,
        thumbFileId: sighting.thumbFileId,
        sourceType: 'Sighting',
        sourceLabel: 'Community sighting',
        // The year in the Philippines.
        observationYear: new Date(sighting.dateSeen.getTime() + 8 * 3_600_000).getUTCFullYear(),
        confidence: 'medium',
        verificationFlag: 'verified',
        status: 'approved',
      })
    } catch (error) {
      await Sighting.updateOne({ _id: sighting._id }, { $unset: { promotedRecordId: 1 } })
      throw error
    }
    await recordAudit({
      actor,
      ...target,
      action: 'sighting.promote',
      summary: `${labels.sighting(sighting)}: added as a distribution record`,
      metadata: { recordId: String(recordId) },
    })
    promoted += 1
  }
  return promoted
}
