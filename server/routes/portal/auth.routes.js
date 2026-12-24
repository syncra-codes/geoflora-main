import { Router } from 'express'
import { z } from 'zod'
import { authController } from '../../controllers/portal/auth.controller.js'
import { requireAuth } from '../../middleware/auth.middleware.js'
import { handle } from '../../middleware/error.middleware.js'
import { limitByAddress, limitByEmail } from '../../middleware/rateLimit.middleware.js'
import { requireRole, requireWriteAccess } from '../../middleware/rbac.middleware.js'
import { receiveFile } from '../../middleware/upload.middleware.js'
import { validate } from '../../middleware/validate.middleware.js'
import { latestRequest, submitRequest } from '../../services/credential.service.js'
import { PASSWORD_RULE, isStrongPassword } from '../../services/passwords.js'
import { short } from './fields.js'

// Long enough for any real password, short enough that hashing it costs nothing extra.
const typed = z.string().min(1).max(200)
const newPassword = z.string().refine(isStrongPassword, PASSWORD_RULE)

const schemas = {
  login: z.strictObject({ email: z.string().trim().min(1).max(254), password: typed }),
  setupPassword: z.strictObject({ setupToken: z.string().min(1), newPassword }),
  changePassword: z.strictObject({ currentPassword: typed, newPassword }),
  credentialRequest: z.strictObject({
    profession: short.optional(),
    affiliation: short.optional(),
    reason: z.string().trim().min(1).max(500),
  }),
}

export function authRoutes(settings, mail) {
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

  // A Verifier's request to change what their profile says about them.
  const verifierOnly = [signedIn, requireRole('admin')]
  router.get('/credential-request', ...verifierOnly, handle(async (req, res) => {
    res.json(await latestRequest(req.auth.user))
  }))
  router.post('/credential-request', ...verifierOnly, requireWriteAccess, receiveFile('evidence', settings),
    validate(schemas.credentialRequest), handle(async (req, res) => {
      res.status(201).json(await submitRequest(req.auth.user, req.body, req.file, mail))
    }))

  return router
}
