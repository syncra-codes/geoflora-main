// Signs a portal request in from its Bearer token.
import { User } from '../models/index.js'
import { STAFF_ROLES } from '../models/shared.js'
import { canSignIn, findSession } from '../services/sessions.js'
import { readToken } from '../services/tokens.js'
import { AppError } from './error.middleware.js'

export const MEDIA_COOKIE = 'gf_media'

export const unauthenticated = () => new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue.')

export const bearerToken = req => /^Bearer (\S+)$/.exec(req.get('authorization') ?? '')?.[1]

// Who is asking for a file, by Bearer token or media cookie. Null when neither works.
export async function signedInUser(req, settings) {
  const token = bearerToken(req)
  const claims = token
    ? readToken(token, 'portal', settings)
    : readToken(req.cookies?.[MEDIA_COOKIE], 'media', settings)
  const session = claims && await findSession(claims.sid, claims.sub)
  const user = session && await User.findById(claims.sub)
  return canSignIn(user, claims?.tv) ? user : null
}

// The account and session are read on every request, so disabling one takes effect at once.
export const requireAuth = settings => async (req, _res, next) => {
  try {
    const claims = readToken(bearerToken(req), 'portal', settings)
    if (!claims) throw unauthenticated()

    const session = await findSession(claims.sid, claims.sub)
    const user = session && await User.findById(claims.sub)
    if (!canSignIn(user, claims.tv)) throw unauthenticated()
    if (!STAFF_ROLES.includes(user.role)) throw new AppError(403, 'FORBIDDEN', 'This is for GeoFlora staff.')

    req.auth = { user, session, accessExpiresAt: new Date(claims.exp * 1000) }
    next()
  } catch (error) {
    next(error)
  }
}
