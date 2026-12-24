// One session per signed-in device.
import mongoose from 'mongoose'
import { Session, User } from '../models/index.js'
import { hashRefreshToken, newRefreshToken, sessionIdOf } from './tokens.js'

// Two tabs can refresh at the same moment; the second still holds the old token.
const ROTATION_GRACE_MS = 10_000

const live = () => ({ revokedAt: null, expiresAt: { $gt: new Date() } })

export const canSignIn = (user, tokenVersion) =>
  user?.status === 'active' && !user.mustChangePassword && user.tokenVersion === tokenVersion

export async function startSession(user, label, settings, lifetimeMs = settings.portalRefreshTtlMs) {
  const _id = new mongoose.Types.ObjectId()
  const refreshToken = newRefreshToken(_id)
  const session = await Session.create({
    _id,
    userId: user._id,
    refreshTokenHash: hashRefreshToken(refreshToken, settings),
    tokenVersion: user.tokenVersion,
    label,
    // Fixed at sign-in: refreshing does not make a session last longer.
    expiresAt: new Date(Date.now() + lifetimeMs),
  })
  return { session, refreshToken }
}

export const findSession = (id, userId) => Session.findOne({ _id: id, userId, ...live() })

export const listSessions = userId => Session.find({ userId, ...live() }).sort({ lastActiveAt: -1 })

export const revokeSessions = (userId, { except } = {}) =>
  Session.updateMany({ userId, revokedAt: null, ...(except && { _id: { $ne: except } }) }, { revokedAt: new Date() })

export async function revokeByToken(token, settings) {
  const _id = sessionIdOf(token)
  if (!_id) return
  await Session.updateOne({ _id, refreshTokenHash: hashRefreshToken(token, settings) }, { revokedAt: new Date() })
}

export const revokeById = _id => Session.updateOne({ _id }, { revokedAt: new Date() })

// A new refresh token for the same session, or null when this one no longer works.
export async function rotateSession(token, settings) {
  const _id = sessionIdOf(token)
  if (!_id) return null

  const presented = hashRefreshToken(token, settings)
  const refreshToken = newRefreshToken(_id)
  const session = await Session.findOneAndUpdate(
    { _id, refreshTokenHash: presented, ...live() },
    {
      refreshTokenHash: hashRefreshToken(refreshToken, settings),
      previousTokenHash: presented,
      rotatedAt: new Date(),
      lastActiveAt: new Date(),
    },
    { returnDocument: 'after' }
  )

  if (!session) {
    // A replaced token coming back later means someone copied it.
    await Session.updateOne(
      { _id, previousTokenHash: presented, rotatedAt: { $lt: new Date(Date.now() - ROTATION_GRACE_MS) } },
      { revokedAt: new Date() }
    )
    return null
  }

  const user = await User.findById(session.userId)
  if (!canSignIn(user, session.tokenVersion)) {
    await revokeById(_id)
    return null
  }
  return { user, session, refreshToken }
}
