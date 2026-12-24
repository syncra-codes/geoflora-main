// Tells the other side of a review that an entry or map record is waiting for them.
import { Plant, Record, Review, User } from '../models/index.js'
import { labels } from './workflow.service.js'

// Past the Verifier's undo window, with its allowance for a slow network.
const AFTER_UNDO_MS = 3000

const KINDS = { plant: 'catalog entry', record: 'map record' }
const RETURNS = { changes_requested: 'Changes requested', rejected: 'Rejected', flagged: 'Flagged' }

const working = filter => User.find({ ...filter, status: 'active', accessLevel: { $ne: 'read_only' } }, 'email')

async function nameOf(type, id) {
  if (type === 'plant') return labels.plant(await Plant.findById(id))
  const record = await Record.findById(id)
    .populate('plantId', 'englishName tagalogName').populate('provinceId', 'name')
  return `${labels.plant(record.plantId)} in ${record.provinceId.name}`
}

// Sent for review: every Verifier who can decide it.
async function handOff(mail, { portalUrl }, type, result, actor) {
  const [name, verifiers] = await Promise.all([nameOf(type, result.id), working({ role: 'admin' })])
  await Promise.all(verifiers.map(verifier => mail.send({
    type: 'review_waiting',
    to: verifier.email,
    subject: `Waiting for your review: ${name}`,
    text: `${actor.displayName} sent the ${KINDS[type]} “${name}” for review.\n\nSign in: ${portalUrl}/verification`,
    targetType: type,
    targetId: result.id,
  })))
}

// Returned by the Verifier: the Admin who sent it, or all of them if that one has left.
async function sendBack(mail, { portalUrl }, type, result, actor) {
  const [name, review, sent] = await Promise.all([
    nameOf(type, result.id),
    Review.findById(result.reviewId),
    Review.findOne({
      targetType: type, targetId: result.id, reviewerRole: 'super_admin', decision: { $in: ['approved', 'submitted'] },
    }).sort({ _id: -1 }),
  ])
  let admins = sent ? await working({ _id: sent.reviewerId, role: 'super_admin' }) : []
  if (!admins.length) admins = await working({ role: 'super_admin' })
  await Promise.all(admins.map(admin => mail.queue({
    type: 'review_returned',
    to: admin.email,
    subject: `${RETURNS[review.decision]}: ${name}`,
    text: `${actor.displayName} returned the ${KINDS[type]} “${name}” with this note:\n\n${review.reason}` +
      `\n\nSign in: ${portalUrl}/admin`,
    targetType: type,
    targetId: result.id,
    reviewId: review._id,
    sendAfter: new Date(result.undoUntil.getTime() + AFTER_UNDO_MS),
  })))
}

// result: what the workflow returned. Never throws: the step is already saved.
export const announcer = (mail, settings) => async (type, result, actor) => {
  try {
    if (result.status === 'in_verifier_review') await handOff(mail, settings, type, result, actor)
    // An Admin returning something to themselves needs no email.
    else if (result.status === 'changes_requested' && actor.role === 'admin') {
      await sendBack(mail, settings, type, result, actor)
    }
  } catch (error) {
    console.error(`Review email not recorded: ${error.message}`)
  }
}
