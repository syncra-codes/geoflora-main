// /api/portal/auth: sign-in, sessions and passwords for staff.
import { bearerToken, unauthenticated } from '../../middleware/auth.middleware.js'
import { AppError, handle } from '../../middleware/error.middleware.js'
import { User } from '../../models/index.js'
import { STAFF_ROLES } from '../../models/shared.js'
import { hashPassword, passwordMatches } from '../../services/passwords.js'
import {
  listSessions, revokeById, revokeByToken, revokeSessions, rotateSession, startSession,
} from '../../services/sessions.js'
import {
  MEDIA_COOKIE, readToken, signAccessToken, signMediaToken, signSetupToken,
} from '../../services/tokens.js'

const COOKIE = 'gf_refresh'

const invalidCredentials = () => new AppError(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect.')

const profile = user => ({
  id: String(user._id),
  email: user.email,
  displayName: user.displayName,
  role: user.role,
  isOwner: user.isOwner,
  accessLevel: user.accessLevel,
  profession: user.profession,
  affiliation: user.affiliation,
  status: user.status,
})

function deviceLabel(agent = '') {
  const match = choices => choices.find(([pattern]) => pattern.test(agent))?.[1]
  const browser = match([[/Edg\//, 'Edge'], [/OPR\//, 'Opera'], [/Firefox\//, 'Firefox'], [/Chrome\//, 'Chrome'], [/Safari\//, 'Safari']])
  const system = match([[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Mac OS/, 'Mac'], [/Linux/, 'Linux']])
  return browser && system ? `${browser} on ${system}` : 'Unknown device'
}

export function authController(settings) {
  const cookie = {
    httpOnly: true,
    sameSite: 'lax',
    secure: settings.nodeEnv === 'production',
    path: '/api/portal/auth',
  }
  // Read-only, and sent to files alone, so private pictures load in <img> tags.
  const mediaCookie = { ...cookie, path: '/api/media' }

  function sendSignedIn(res, user, session, refreshToken) {
    const accessToken = signAccessToken(user, session._id, settings)
    res.cookie(COOKIE, refreshToken, { ...cookie, expires: session.expiresAt })
    res.cookie(MEDIA_COOKIE, signMediaToken(user, session._id, session.expiresAt, settings),
      { ...mediaCookie, expires: session.expiresAt })
    res.json({
      accessToken,
      accessExpiresAt: new Date(readToken(accessToken, 'portal', settings).exp * 1000),
      sessionExpiresAt: session.expiresAt,
      user: profile(user),
    })
  }

  async function signIn(req, res, user) {
    const { session, refreshToken } = await startSession(user, deviceLabel(req.get('user-agent')), settings)
    await User.updateOne({ _id: user._id }, { lastLoginAt: new Date() })
    sendSignedIn(res, user, session, refreshToken)
  }

  // Saving a new password ends every session and every token signed before it.
  async function replacePassword(user, newPassword) {
    if (await passwordMatches(newPassword, user.passwordHash)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Check the fields and try again.',
        [{ field: 'newPassword', message: 'Choose a password you are not already using.' }])
    }
    user.passwordHash = await hashPassword(newPassword)
    user.mustChangePassword = false
    user.status = 'active'
    user.tokenVersion += 1
    await user.save()
    await revokeSessions(user._id)
  }

  return {
    login: handle(async (req, res) => {
      const { email, password } = req.body
      const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash')
      const matches = await passwordMatches(password, user?.passwordHash)
      if (!user?.passwordHash || !matches) throw invalidCredentials()

      // Only someone who knows the password learns anything about the account.
      if (!STAFF_ROLES.includes(user.role)) throw new AppError(403, 'FORBIDDEN', 'This account signs in from the mobile app.')
      if (user.status === 'disabled') throw new AppError(403, 'ACCOUNT_DISABLED', 'This account is disabled.')
      if (user.status === 'invited' || user.mustChangePassword) {
        throw new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'Set your own password to continue.',
          { setupToken: signSetupToken(user, settings) })
      }
      await signIn(req, res, user)
    }),

    setupPassword: handle(async (req, res) => {
      const claims = readToken(req.body.setupToken, 'portal-setup', settings)
      const user = claims && await User.findById(claims.sub).select('+passwordHash')
      if (!user || user.status === 'disabled' || user.tokenVersion !== claims.tv) throw unauthenticated()

      await replacePassword(user, req.body.newPassword)
      await signIn(req, res, user)
    }),

    refresh: handle(async (req, res) => {
      const rotated = await rotateSession(req.cookies[COOKIE], settings)
      // The cookie stays: another tab may already hold the newer one.
      if (!rotated) throw unauthenticated()
      if (!STAFF_ROLES.includes(rotated.user.role)) {
        await revokeById(rotated.session._id)
        throw unauthenticated()
      }
      sendSignedIn(res, rotated.user, rotated.session, rotated.refreshToken)
    }),

    logout: handle(async (req, res) => {
      await revokeByToken(req.cookies[COOKIE], settings)
      const claims = readToken(bearerToken(req), 'portal', settings)
      if (claims) await revokeById(claims.sid)
      res.clearCookie(COOKIE, cookie)
      res.clearCookie(MEDIA_COOKIE, mediaCookie)
      res.status(204).end()
    }),

    me: handle(async (req, res) => {
      const { user, session, accessExpiresAt } = req.auth
      res.json({ accessExpiresAt, sessionExpiresAt: session.expiresAt, user: profile(user) })
    }),

    changePassword: handle(async (req, res) => {
      const user = await User.findById(req.auth.user._id).select('+passwordHash')
      // Not a 401: the sign-in is fine, the typed password is not.
      if (!await passwordMatches(req.body.currentPassword, user.passwordHash)) {
        throw new AppError(400, 'INCORRECT_PASSWORD', 'The current password is incorrect.')
      }
      await replacePassword(user, req.body.newPassword)
      await signIn(req, res, user)
    }),

    sessions: handle(async (req, res) => {
      const current = String(req.auth.session._id)
      const sessions = await listSessions(req.auth.user._id)
      res.json({
        data: sessions.map(({ _id, label, lastActiveAt }) =>
          ({ id: String(_id), label, lastActiveAt, current: String(_id) === current })),
      })
    }),

    revokeOthers: handle(async (req, res) => {
      await revokeSessions(req.auth.user._id, { except: req.auth.session._id })
      res.status(204).end()
    }),
  }
}
