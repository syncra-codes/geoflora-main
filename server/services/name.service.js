// Plant names the catalog does not know. The Verifier records a decision; the Admin applies it.
import { AppError } from '../middleware/error.middleware.js'
import { NameIssue, Plant, Review, User } from '../models/index.js'
import { audit, findOr404, invalid } from './content.js'
import { UNDO_WINDOW_MS } from './workflow.service.js'

const NEEDS_NAME = ['different_species', 'corrected_spelling']
const NAME_FIELDS = ['englishName', 'tagalogName', 'scientificName', 'localNames', 'scientificSynonyms']
// Compares names without minding capital letters.
const ANY_CASE = { locale: 'en', strength: 2 }

// A name the catalog does not have becomes a question for the Verifier, once.
export async function askAboutName(label, question, extra) {
  const known = await Plant.exists({ $or: NAME_FIELDS.map(field => ({ [field]: label })) }).collation(ANY_CASE)
  if (known || await NameIssue.exists({ label }).collation(ANY_CASE)) return
  await NameIssue.create({ ...extra, label, question })
}
const conflict = () => new AppError(409, 'CONFLICT', 'Someone else changed this. Reload and try again.')

// reviewers: display names by id.
const view = (issue, reviewers) => ({
  id: String(issue._id),
  datasetRow: issue.datasetRow,
  label: issue.label,
  scientificName: issue.scientificName,
  question: issue.question,
  status: issue.status,
  decision: issue.decision?.option ? {
    option: issue.decision.option,
    correctedName: issue.decision.correctedName,
    reason: issue.decision.reason,
    link: issue.decision.link,
    reviewerName: reviewers.get(String(issue.decision.reviewerId)),
    at: issue.decision.at,
  } : undefined,
})

async function reviewersOf(issues) {
  const ids = issues.map(issue => issue.decision?.reviewerId).filter(Boolean)
  const people = await User.find({ _id: { $in: ids } }, 'displayName').lean()
  return new Map(people.map(person => [String(person._id), person.displayName]))
}

export async function listNames({ status, page, limit }) {
  const filter = status ? { status } : {}
  const [issues, total] = await Promise.all([
    NameIssue.find(filter).sort({ datasetRow: 1, _id: 1 }).skip((page - 1) * limit).limit(limit),
    NameIssue.countDocuments(filter),
  ])
  const reviewers = await reviewersOf(issues)
  return { data: issues.map(issue => view(issue, reviewers)), meta: { page, limit, total } }
}

export async function decideName(actor, id, { option, correctedName, reason, link }, now = new Date()) {
  if (NEEDS_NAME.includes(option) && !correctedName) throw invalid('correctedName', 'Give the name to use.')
  const issue = await findOr404(NameIssue, id)
  if (issue.status === 'decided') throw conflict()

  // "Cannot decide yet" is recorded, and the name stays open.
  const status = option === 'cannot_decide' ? 'open' : 'decided'
  const decision = {
    option,
    correctedName: NEEDS_NAME.includes(option) ? correctedName : undefined,
    reason,
    link: link || undefined,
    reviewerId: actor._id,
    at: now,
  }
  const review = new Review({
    targetType: 'nameIssue',
    targetId: issue._id,
    reviewerId: actor._id,
    reviewerRole: actor.role,
    decision: status === 'decided' ? 'name_decided' : 'deferred',
    reason,
    previousStatus: issue.status,
    newStatus: status,
    previousDecision: issue.decision?.option ? issue.decision.toObject() : undefined,
    undoUntil: new Date(now.getTime() + UNDO_WINDOW_MS),
  })
  await review.validate()

  // Matches only if nobody has touched the name since it was read.
  const { matchedCount } = await NameIssue.updateOne(
    { _id: issue._id, status: issue.status, updatedAt: issue.updatedAt }, { status, decision })
  if (!matchedCount) throw conflict()
  await review.save()
  const outcome = status === 'decided' ? 'decided' : 'left open'
  await audit(actor, 'decide', 'nameIssue', issue._id, `${issue.label}: name ${outcome}`)

  const saved = await NameIssue.findById(issue._id)
  return {
    ...view(saved, await reviewersOf([saved])),
    reviewId: String(review._id),
    undoUntil: review.undoUntil,
  }
}
