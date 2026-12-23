// Signs a portal request in from its Bearer token.
import { User } from '../models/index.js'
import { STAFF_ROLES } from '../models/shared.js'
import { canSignIn, findSession } from '../services/sessions.js'
import { readToken } from '../services/tokens.js'
import { AppError } from './error.middleware.js'

export const unauthenticated = () => new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue.')

export const bearerToken = req => /^Bearer (\S+)$/.exec(req.get('authorization') ?? '')?.[1]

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
