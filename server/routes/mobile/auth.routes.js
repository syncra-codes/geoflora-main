// /api/mobile/auth: app accounts. Tokens travel in the body and the Bearer header, never in cookies.
import { Router } from 'express'
import { z } from 'zod'
import { requireAppUser, unauthenticated } from '../../middleware/auth.middleware.js'
import { AppError, handle } from '../../middleware/error.middleware.js'
import { limitByAddress, limitByEmail, limitRegistrations } from '../../middleware/rateLimit.middleware.js'
import { validate } from '../../middleware/validate.middleware.js'
import { User } from '../../models/index.js'
import { PASSWORD_RULE, hashPassword, isStrongPassword, passwordMatches } from '../../services/passwords.js'
import { revokeById, rotateSession, startSession } from '../../services/sessions.js'
import { readToken, signAppToken } from '../../services/tokens.js'

// Unknown fields are dropped, so a role or status sent by the phone does nothing.
const displayName = z.string().trim().min(1).max(80)
const schemas = {
  register: z.object({
    email: z.string().trim().max(254).pipe(z.email('Use an email address.')),
    password: z.string().refine(isStrongPassword, PASSWORD_RULE),
    displayName,
  }),
  login: z.object({ email: z.string().trim().min(1).max(254), password: z.string().min(1).max(200) }),
  refresh: z.object({ refreshToken: z.string().min(1).max(200) }),
  profile: z.object({ displayName }),
}

const profile = user => ({
  id: String(user._id), email: user.email, displayName: user.displayName, role: user.role, status: user.status,
})

const emailInUse = () => new AppError(409, 'EMAIL_IN_USE', 'That email already has an account.')

export function appAuthRoutes(settings) {
  const router = Router()
  const signedIn = requireAppUser(settings)

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  function sendSignedIn(res, user, session, refreshToken, status = 200) {
    const accessToken = signAppToken(user, session._id, settings)
    res.status(status).json({
      accessToken,
      accessExpiresAt: new Date(readToken(accessToken, 'mobile', settings).exp * 1000),
      refreshToken,
      sessionExpiresAt: session.expiresAt,
      user: profile(user),
    })
  }

  async function signIn(res, user, status) {
    const { session, refreshToken } = await startSession(user, 'GeoFlora app', settings, settings.mobileRefreshTtlMs)
    await User.updateOne({ _id: user._id }, { lastLoginAt: new Date() })
    sendSignedIn(res, user, session, refreshToken, status)
  }

  router.post('/register', limitRegistrations(settings.appLimits), validate(schemas.register), handle(async (req, res) => {
    const { email, password, displayName } = req.body
    if (await User.exists({ email: email.toLowerCase() })) throw emailInUse()
    let user
    try {
      user = await User.create({
        email, displayName, role: 'mobile_user', status: 'active', passwordHash: await hashPassword(password),
      })
    } catch (error) {
      // Two requests for the same email at once.
      if (error.code === 11000) throw emailInUse()
      throw error
    }
    await signIn(res, user, 201)
  }))

  router.post('/login', limitByAddress(settings.rateLimits), limitByEmail(settings.rateLimits),
    validate(schemas.login), handle(async (req, res) => {
      const { email, password } = req.body
      const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash')
      const matches = await passwordMatches(password, user?.passwordHash)
      if (!user?.passwordHash || !matches) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect.')
      }
      if (user.role !== 'mobile_user') throw new AppError(403, 'FORBIDDEN', 'This account signs in on the staff website.')
      if (user.status !== 'active') throw new AppError(403, 'ACCOUNT_DISABLED', 'This account is disabled.')
      await signIn(res, user)
    }))

  router.post('/refresh', limitByAddress(settings.rateLimits), validate(schemas.refresh), handle(async (req, res) => {
    const rotated = await rotateSession(req.body.refreshToken, settings)
    if (!rotated) throw unauthenticated()
    if (rotated.user.role !== 'mobile_user') {
      await revokeById(rotated.session._id)
      throw unauthenticated()
    }
    sendSignedIn(res, rotated.user, rotated.session, rotated.refreshToken)
  }))

  router.post('/logout', signedIn, handle(async (req, res) => {
    await revokeById(req.auth.session._id)
    res.status(204).end()
  }))

  router.get('/me', signedIn, handle(async (req, res) => {
    res.json({ user: profile(req.auth.user) })
  }))

  router.patch('/me', signedIn, validate(schemas.profile), handle(async (req, res) => {
    req.auth.user.displayName = req.body.displayName
    await req.auth.user.save()
    res.json({ user: profile(req.auth.user) })
  }))

  return router
}
