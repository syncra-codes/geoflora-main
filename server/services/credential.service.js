// A Verifier asks to change their profession or affiliation, with proof; an Admin decides.
import mongoose from 'mongoose'
import { AppError } from '../middleware/error.middleware.js'
import { CredentialRequest, User } from '../models/index.js'
import { audit, findOr404, invalid, mediaUrl } from './content.js'
import { deleteImage, saveEvidence } from './media.service.js'

const view = request => request && {
  id: String(request._id),
  profession: request.profession,
  affiliation: request.affiliation,
  reason: request.reason,
  status: request.status,
  returnNote: request.returnNote,
  evidenceUrl: mediaUrl(request.evidenceFileId),
  createdAt: request.createdAt,
  decidedAt: request.decidedAt,
}

const pending = () =>
  new AppError(409, 'REQUEST_PENDING', 'You already have a request waiting for an Admin.')

export const pendingRequestOf = async user =>
  view(await CredentialRequest.findOne({ userId: user._id, status: 'pending' }))

// The sender's newest request, so their profile can show where it stands.
export async function latestRequest(user) {
  const request = await CredentialRequest.findOne({ userId: user._id }).sort({ _id: -1 })
  return { request: view(request) }
}

export async function submitRequest(user, { profession, affiliation, reason }, file, mail) {
  if (!profession && !affiliation) throw invalid('profession', 'Say what should change.')
  if (!file) throw invalid('evidence', 'Attach a PDF or a picture that shows the change.')
  if (await CredentialRequest.exists({ userId: user._id, status: 'pending' })) throw pending()

  const _id = new mongoose.Types.ObjectId()
  const evidenceFileId = await saveEvidence(file.buffer, { ownerId: _id, uploadedBy: user._id })
  let request
  try {
    request = await CredentialRequest.create(
      { _id, userId: user._id, profession, affiliation, reason, evidenceFileId })
  } catch (error) {
    await deleteImage(evidenceFileId)
    // Two sent at the same moment: the index keeps one.
    if (error.code === 11000) throw pending()
    throw error
  }
  await audit(user, 'credential_request', 'user', user._id, `${user.displayName}: asked for a credential change`)

  const admins = await User.find(
    { role: 'super_admin', status: 'active', accessLevel: { $ne: 'read_only' } }, 'email')
  await Promise.all(admins.map(admin => mail.send({
    type: 'credential_submitted',
    to: admin.email,
    subject: 'A credential change to review',
    text: `${user.displayName} asked to change their profession or affiliation. Sign in to GeoFlora to review it.`,
    targetType: 'user',
    targetId: user._id,
  })))
  return view(request)
}

export async function listRequests({ status, userId, page, limit }) {
  const filter = { status, ...(userId && { userId }) }
  const [requests, total] = await Promise.all([
    CredentialRequest.find(filter).sort({ _id: 1 }).skip((page - 1) * limit).limit(limit)
      .populate('userId', 'displayName email profession affiliation'),
    CredentialRequest.countDocuments(filter),
  ])
  return {
    data: requests.map(request => ({
      ...view(request),
      user: {
        id: String(request.userId._id),
        displayName: request.userId.displayName,
        email: request.userId.email,
      },
      current: { profession: request.userId.profession, affiliation: request.userId.affiliation },
    })),
    meta: { page, limit, total },
  }
}

export async function decideRequest(actor, id, { decision, note }, mail) {
  const approve = decision === 'approve'
  if (!approve && !note) throw invalid('note', 'Say what needs to change.')
  const request = await findOr404(CredentialRequest, id)

  // Matches only while nobody else has decided it.
  const { modifiedCount } = await CredentialRequest.updateOne({ _id: request._id, status: 'pending' }, {
    status: approve ? 'approved' : 'returned',
    decidedBy: actor._id,
    decidedAt: new Date(),
    ...(!approve && { returnNote: note }),
  })
  if (!modifiedCount) throw new AppError(409, 'CONFLICT', 'This request has already been decided.')

  const user = await User.findById(request.userId)
  if (approve) {
    if (request.profession) user.profession = request.profession
    if (request.affiliation) user.affiliation = request.affiliation
    await user.save()
  }
  await audit(actor, approve ? 'credential_approve' : 'credential_return', 'user', user._id,
    `${user.displayName}: credential change ${approve ? 'approved' : 'returned'}`)
  await mail.send({
    type: 'credential_decided',
    to: user.email,
    subject: approve ? 'Your credential change was approved' : 'Your credential change was returned',
    text: approve
      ? `Hello ${user.displayName},\n\nYour profile now shows the new details.`
      : `Hello ${user.displayName},\n\nAn Admin returned your request with this note:\n\n${note}`,
    targetType: 'user',
    targetId: user._id,
  })
  return view(await CredentialRequest.findById(request._id))
}
