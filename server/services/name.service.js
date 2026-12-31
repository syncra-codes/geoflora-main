// Plant names the catalog does not know. The Verifier records a decision; the Admin applies it.
import { AppError } from '../middleware/error.middleware.js'
import { NameIssue, Plant, Review, User } from '../models/index.js'
import { assertUnlocked, audit, findOr404, invalid, saveEdit } from './content.js'
import { UNDO_WINDOW_MS, idsStillUndoable, labels } from './workflow.service.js'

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
const conflict = message => new AppError(409, 'CONFLICT', message ?? 'Someone else changed this. Reload and try again.')

const view = (issue, people, plants) => ({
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
    reviewerName: people.get(String(issue.decision.reviewerId)),
    at: issue.decision.at,
  } : undefined,
  applied: issue.applied?.plantId ? {
    plantId: String(issue.applied.plantId),
    plantName: plants.get(String(issue.applied.plantId)),
    byName: people.get(String(issue.applied.by)),
    at: issue.applied.at,
  } : undefined,
})

async function lookUp(issues) {
  const userIds = issues.flatMap(issue => [issue.decision?.reviewerId, issue.applied?.by]).filter(Boolean)
  const plantIds = issues.map(issue => issue.applied?.plantId).filter(Boolean)
  const [users, plants] = await Promise.all([
    userIds.length ? User.find({ _id: { $in: userIds } }, 'displayName').lean() : [],
    plantIds.length ? Plant.find({ _id: { $in: plantIds } }, 'tagalogName englishName scientificName').lean() : [],
  ])
  return {
    people: new Map(users.map(person => [String(person._id), person.displayName])),
    plants: new Map(plants.map(plant => [String(plant._id), labels.plant(plant)])),
  }
}

export async function listNames({ status, page, limit }) {
  const filter = status ? { status } : {}
  const [issues, total] = await Promise.all([
    NameIssue.find(filter).sort({ datasetRow: 1, _id: 1 }).skip((page - 1) * limit).limit(limit),
    NameIssue.countDocuments(filter),
  ])
  const { people, plants } = await lookUp(issues)
  return { data: issues.map(issue => view(issue, people, plants)), meta: { page, limit, total } }
}

export async function listAdminNames({ applied, page, limit }) {
  const filter = {
    status: 'decided',
    ...(applied === true && { 'applied.plantId': { $ne: null } }),
    ...(applied === false && { applied: null }),
  }
  const [issues, total] = await Promise.all([
    NameIssue.find(filter).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
    NameIssue.countDocuments(filter),
  ])
  const { people, plants } = await lookUp(issues)
  return { data: issues.map(issue => view(issue, people, plants)), meta: { page, limit, total } }
}

export async function applyName(actor, id, { plantId, listAsLocalName = false }, now = new Date()) {
  const issue = await findOr404(NameIssue, id)
  if (issue.status !== 'decided') throw conflict('Only a decided name can be applied.')
  if ((await idsStillUndoable('nameIssue', now)).has(String(issue._id))) {
    throw conflict('Wait for the Verifier’s undo window to pass before applying this name.')
  }
  if (listAsLocalName && issue.decision?.option === 'corrected_spelling') {
    throw invalid('listAsLocalName', 'A corrected spelling cannot be listed publicly as a local name.')
  }
  const plant = await Plant.findById(plantId)
  if (!plant) throw invalid('plantId', 'That plant is not in the catalog.')

  if (listAsLocalName) {
    assertUnlocked(plant)
    const wanted = issue.label.toLowerCase()
    const exists = (plant.localNames ?? []).some(name => name.trim().toLowerCase() === wanted)
    if (!exists) {
      await saveEdit('plant', plant, actor, target => {
        target.localNames = [...(target.localNames ?? []), issue.label]
      })
    }
  }

  issue.applied = { plantId: plant._id, by: actor._id, at: now }
  await issue.save()
  await audit(actor, 'apply', 'nameIssue', issue._id,
    `${issue.label}: applied to ${labels.plant(plant)}${listAsLocalName ? ' (listed as local name)' : ''}`)
  const { people, plants } = await lookUp([issue])
  return view(issue, people, plants)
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
  const { people, plants } = await lookUp([saved])
  return {
    ...view(saved, people, plants),
    reviewId: String(review._id),
    undoUntil: review.undoUntil,
  }
}
