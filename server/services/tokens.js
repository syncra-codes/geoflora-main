// Access and setup tokens are signed JWTs. A refresh token is random and only its hash is stored.
import { createHmac, randomBytes } from 'node:crypto'
import jwt from 'jsonwebtoken'

const ISSUER = 'geoflora'
const SETUP_TTL_SECONDS = 15 * 60

function sign(claims, userId, audience, expiresIn, settings) {
  return jwt.sign(claims, settings.jwtAccessSecret, {
    algorithm: 'HS256', issuer: ISSUER, audience, subject: String(userId), expiresIn,
  })
}

export const signAccessToken = (user, sessionId, settings) =>
  sign({ role: user.role, tv: user.tokenVersion, sid: String(sessionId) }, user._id, 'portal',
    Math.floor(settings.portalAccessTtlMs / 1000), settings)

// The app's tokens carry their own audience, so neither side accepts the other's.
export const signAppToken = (user, sessionId, settings) =>
  sign({ tv: user.tokenVersion, sid: String(sessionId) }, user._id, 'mobile',
    Math.floor(settings.mobileAccessTtlMs / 1000), settings)

export const signSetupToken = (user, settings) =>
  sign({ tv: user.tokenVersion }, user._id, 'portal-setup', SETUP_TTL_SECONDS, settings)

export const MEDIA_COOKIE = 'gf_media'

// For <img> requests, which carry no header. It only reads files and ends with the session.
export const signMediaToken = (user, sessionId, expiresAt, settings) =>
  sign({ tv: user.tokenVersion, sid: String(sessionId) }, user._id, 'media',
    Math.max(1, Math.floor((expiresAt - Date.now()) / 1000)), settings)

// The claims, or null when the token is not ours, not for this use, or too old.
export function readToken(token, audience, settings) {
  try {
    return jwt.verify(token, settings.jwtAccessSecret, { algorithms: ['HS256'], issuer: ISSUER, audience })
  } catch {
    return null
  }
}

export const newRefreshToken = sessionId => `${sessionId}.${randomBytes(32).toString('base64url')}`

export const sessionIdOf = token => /^([a-f0-9]{24})\.[\w-]{43}$/.exec(token ?? '')?.[1]

export const hashRefreshToken = (token, settings) =>
  createHmac('sha256', settings.jwtRefreshSecret).update(token).digest('hex')
