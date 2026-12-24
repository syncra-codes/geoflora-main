// Staff accounts as Admins manage them. A temporary password goes out by email and is kept nowhere.
import { randomBytes } from 'node:crypto'
import { AppError } from '../middleware/error.middleware.js'
import { AuditLog, CredentialRequest, User } from '../models/index.js'
import { STAFF_ROLES } from '../models/shared.js'
import { assertCanChangeAccount, assertCanCreateAccount } from './accountGuards.js'
import { audit, checkDocument, escapeRegex, findOr404 } from './content.js'
import { pendingRequestOf } from './credential.service.js'
import { hashPassword, isStrongPassword } from './passwords.js'
import { revokeSessions } from './sessions.js'

const view = user => ({
  id: String(user._id),
  email: user.email,
  displayName: user.displayName,
  role: user.role,
  isOwner: user.isOwner,
  accessLevel: user.accessLevel,
  status: user.status,
  profession: user.profession,
  affiliation: user.affiliation,
  lastLoginAt: user.lastLoginAt,
  createdAt: user.createdAt,
})

export async function listAccounts(actor, { q, role, status, accessLevel, page, limit }) {
  // Only the Super Admin sees the Admin accounts.
  if (role === 'super_admin') assertCanCreateAccount(actor, role)
  const text = q && new RegExp(escapeRegex(q), 'i')
  const filter = {
    role,
    ...(status && { status }),
    ...(accessLevel && { accessLevel }),
    ...(text && { $or: [{ displayName: text }, { email: text }] }),
  }
  const [users, total] = await Promise.all([
    User.find(filter).collation({ locale: 'en' }).sort({ displayName: 1, _id: 1 })
      .skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ])
  const waiting = await CredentialRequest.distinct('userId',
    { status: 'pending', userId: { $in: users.map(user => user._id) } })
  const pending = new Set(waiting.map(String))
  return {
    data: users.map(user => ({ ...view(user), credentialPending: pending.has(String(user._id)) })),
    meta: { page, limit, total },
  }
}

// A staff account this Admin may manage.
async function findAccount(actor, id) {
  const user = await findOr404(User, id, { role: { $in: STAFF_ROLES } })
  assertCanCreateAccount(actor, user.role)
  return user
}

// What the person did, and what was done to their account.
async function activityOf(userId) {
  const entries = await AuditLog.find({ $or: [{ actorId: userId }, { targetType: 'user', targetId: userId }] })
    .sort({ createdAt: -1, _id: -1 }).limit(10).lean()
  return entries.map(({ action, summary, actorName, createdAt }) => ({ action, summary, actorName, createdAt }))
}

export async function getAccount(actor, id) {
  const user = await findAccount(actor, id)
  const [credentialRequest, activity] = await Promise.all([pendingRequestOf(user), activityOf(user._id)])
  return { ...view(user), credentialRequest, activity }
}

function temporaryPassword() {
  for (;;) {
    const password = randomBytes(12).toString('base64url')
    if (isStrongPassword(password)) return password
  }
}

function sendAccess(mail, { portalUrl }, user, password, reason) {
  const workspace = user.role === 'super_admin' ? 'admin' : 'verification'
  return mail.send({
    type: `account_${reason}`,
    secret: true,
    to: user.email,
    subject: reason === 'invite' ? 'Your GeoFlora account' : 'Your GeoFlora password was reset',
    text: [
      `Hello ${user.displayName},`,
      reason === 'invite' ? 'An account was made for you on GeoFlora.' : 'Your GeoFlora password was reset.',
      `Sign in: ${portalUrl}/${workspace}/access/sign-in\nEmail: ${user.email}\nTemporary password: ${password}`,
      'You will be asked to set your own password when you sign in.',
    ].join('\n\n'),
    targetType: 'user',
    targetId: user._id,
  })
}

export async function createAccount(actor, { email, displayName, role, accessLevel }, mail, settings) {
  assertCanCreateAccount(actor, role)
  const password = temporaryPassword()
  const user = new User({
    email, displayName, role, accessLevel, mustChangePassword: true, passwordHash: await hashPassword(password),
  })
  await checkDocument(user)
  try {
    await user.save()
  } catch (error) {
    if (error.code !== 11000) throw error
    throw new AppError(409, 'EMAIL_IN_USE', 'That email address already has an account.')
  }
  await audit(actor, 'create', 'user', user._id, `${user.displayName}: account created`,
    { role, accessLevel: user.accessLevel })
  return { ...view(user), emailStatus: await sendAccess(mail, settings, user, password, 'invite') }
}

export async function changeAccount(actor, id, { accessLevel, status }) {
  const user = await findAccount(actor, id)
  await assertCanChangeAccount(actor, user, { accessLevel, status })
  const notes = []

  if (accessLevel && accessLevel !== user.accessLevel) {
    user.accessLevel = accessLevel
    notes.push(['access', `set to ${accessLevel.replace('_', ' ')}`])
  }
  if (status === 'disabled' && user.status !== 'disabled') {
    user.status = 'disabled'
    // Ends their sessions and any token signed before now.
    user.tokenVersion += 1
    notes.push(['disable', 'disabled'])
  } else if (status === 'active' && user.status === 'disabled') {
    // Someone who never set a password goes back to waiting for that.
    user.status = user.mustChangePassword && !user.lastLoginAt ? 'invited' : 'active'
    notes.push(['enable', 'enabled'])
  }

  await user.save()
  if (user.status === 'disabled') await revokeSessions(user._id)
  for (const [action, note] of notes) await audit(actor, action, 'user', user._id, `${user.displayName}: ${note}`)
  return getAccount(actor, id)
}

export async function resetPassword(actor, id, mail, settings) {
  const user = await findAccount(actor, id)
  if (String(user._id) === String(actor._id)) {
    throw new AppError(409, 'OWN_ACCOUNT', 'Change your own password from My account.')
  }
  await assertCanChangeAccount(actor, user, {})
  if (user.status === 'disabled') throw new AppError(409, 'ACCOUNT_DISABLED', 'Enable the account first.')

  const password = temporaryPassword()
  user.passwordHash = await hashPassword(password)
  user.mustChangePassword = true
  user.tokenVersion += 1
  await user.save()
  await revokeSessions(user._id)
  await audit(actor, 'reset_password', 'user', user._id, `${user.displayName}: password reset`)
  return { ...view(user), emailStatus: await sendAccess(mail, settings, user, password, 'reset') }
}
