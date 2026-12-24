// What every editable catalog item shares: finding it, saving an edit safely, and its history.
import { isDeepStrictEqual } from 'node:util'
import mongoose from 'mongoose'
import { AppError } from '../middleware/error.middleware.js'
import { Comment, Review, User } from '../models/index.js'
import { recordAudit } from './audit.service.js'
import { transition } from './workflow.service.js'

export const notFound = () => new AppError(404, 'NOT_FOUND', 'That item does not exist.')
export const invalid = (field, message) =>
  new AppError(400, 'VALIDATION_ERROR', 'Check the fields and try again.', [{ field, message }])
const conflict = () => new AppError(409, 'CONFLICT', 'Someone else changed this. Reload and try again.')
const locked = () => new AppError(409, 'LOCKED_IN_REVIEW', 'The Verifier is checking this. It cannot be changed now.')

export const isId = value => /^[a-f\d]{24}$/i.test(String(value))
export const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export const mediaUrl = fileId => (fileId ? `/api/media/${fileId}` : undefined)

export async function findOr404(model, id, filter = {}) {
  const item = isId(id) ? await model.findOne({ ...filter, _id: id }) : null
  if (!item) throw notFound()
  return item
}

export const slugify = text => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

// The first free web name: lagundi, lagundi-2, and so on.
async function freeSlug(model, field, text, fallback) {
  const base = slugify(text).slice(0, 80) || fallback
  let slug = base
  for (let n = 2; await model.exists({ [field]: slug }); n += 1) slug = `${base}-${n}`
  return slug
}

// The model's own rules, answered as a bad request rather than a server fault.
export async function checkDocument(document) {
  try {
    await document.validate()
  } catch (error) {
    if (!(error instanceof mongoose.Error.ValidationError)) throw error
    throw new AppError(400, 'VALIDATION_ERROR', 'Check the fields and try again.',
      Object.values(error.errors).map(({ path, message }) => ({ field: path, message })))
  }
}

// Saves a new document under a free web name. Two made at the same moment can pick the same one,
// so the loser picks again.
export async function saveNew(document, field, text, fallback) {
  for (let attempt = 1; ; attempt += 1) {
    document.set(field, await freeSlug(document.constructor, field, text, fallback))
    await checkDocument(document)
    try {
      return await document.save()
    } catch (error) {
      if (error.code !== 11000 || attempt === 10) throw error
    }
  }
}

export function assertUnlocked(item) {
  if (item.status === 'in_verifier_review') throw locked()
}

// Applies an edit to a plant or record. Content that was already checked goes back to draft, so it
// is reviewed again; the published version is a copy and does not move. Returns whether it changed.
export async function saveEdit(type, item, actor, apply) {
  assertUnlocked(item)
  // Completeness is worked out from the rest, so on its own it is not an edit.
  const written = () => ({ ...item.toObject(), completeness: undefined })
  const before = written()
  const guard = { status: item.status, updatedAt: item.updatedAt }
  apply(item)
  await checkDocument(item)
  if (isDeepStrictEqual(written(), before)) return false

  if (['approved', 'published'].includes(guard.status)) {
    await transition({ type, id: String(item._id), action: 'reopen', actor })
    // The reopening has just moved the status and the time.
    item.$where = { status: 'draft' }
  } else {
    // Matches only if nobody has touched the item since it was read.
    item.$where = guard
  }
  try {
    await item.save()
  } catch (error) {
    if (error instanceof mongoose.Error.DocumentNotFoundError) throw conflict()
    throw error
  }
  return true
}

export const audit = (actor, action, targetType, targetId, summary, metadata) =>
  recordAudit({ actor, action: `${targetType}.${action}`, targetType, targetId, summary, metadata })

export async function addComment(actor, targetType, targetId, body) {
  const comment = await Comment.create({ targetType, targetId, authorId: actor._id, authorRole: actor.role, body })
  return {
    id: String(comment._id), body: comment.body, authorName: actor.displayName,
    authorRole: comment.authorRole, createdAt: comment.createdAt,
  }
}

// The review steps and staff comments of one item, oldest first.
export async function historyOf(targetType, targetId) {
  const target = { targetType, targetId }
  const [reviews, comments] = await Promise.all([
    Review.find(target).sort({ _id: 1 }).lean(),
    Comment.find(target).sort({ _id: 1 }).lean(),
  ])
  const ids = [...reviews.map(review => review.reviewerId), ...comments.map(comment => comment.authorId)]
  const people = await User.find({ _id: { $in: ids } }, 'displayName').lean()
  const nameOf = new Map(people.map(person => [String(person._id), person.displayName]))

  return {
    reviews: reviews.map(review => ({
      id: String(review._id),
      decision: review.decision,
      reason: review.reason,
      reviewerName: nameOf.get(String(review.reviewerId)),
      reviewerRole: review.reviewerRole,
      createdAt: review.createdAt,
      undoneAt: review.undoneAt,
    })),
    comments: comments.map(comment => ({
      id: String(comment._id),
      body: comment.body,
      authorName: nameOf.get(String(comment.authorId)),
      authorRole: comment.authorRole,
      createdAt: comment.createdAt,
    })),
  }
}
