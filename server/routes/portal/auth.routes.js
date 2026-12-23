import { Router } from 'express'
import { z } from 'zod'
import { authController } from '../../controllers/portal/auth.controller.js'
import { requireAuth } from '../../middleware/auth.middleware.js'
import { limitByAddress, limitByEmail } from '../../middleware/rateLimit.middleware.js'
import { validate } from '../../middleware/validate.middleware.js'
import { PASSWORD_RULE, isStrongPassword } from '../../services/passwords.js'

// Long enough for any real password, short enough that hashing it costs nothing extra.
const typed = z.string().min(1).max(200)
const newPassword = z.string().refine(isStrongPassword, PASSWORD_RULE)

const schemas = {
  login: z.strictObject({ email: z.string().trim().min(1).max(254), password: typed }),
  setupPassword: z.strictObject({ setupToken: z.string().min(1), newPassword }),
  changePassword: z.strictObject({ currentPassword: typed, newPassword }),
}

export function authRoutes(settings) {
  const router = Router()
  const controller = authController(settings)
  const signedIn = requireAuth(settings)
  // Each route gets its own counter.
  const byAddress = () => limitByAddress(settings.rateLimits)

  // These responses carry tokens and account details.
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  router.post('/login', byAddress(), limitByEmail(settings.rateLimits), validate(schemas.login), controller.login)
  router.post('/setup-password', byAddress(), validate(schemas.setupPassword), controller.setupPassword)
  router.post('/refresh', byAddress(), controller.refresh)
  router.post('/logout', controller.logout)
  router.get('/me', signedIn, controller.me)
  router.post('/change-password', byAddress(), signedIn, validate(schemas.changePassword), controller.changePassword)
  router.get('/sessions', signedIn, controller.sessions)
  router.post('/sessions/revoke-others', signedIn, controller.revokeOthers)

  return router
}
