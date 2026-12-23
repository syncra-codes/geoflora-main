// /api/portal. Every Admin and Verifier route added later sits behind these checks.
import { Router } from 'express'
import { requireAuth } from '../../middleware/auth.middleware.js'
import { requireRole, requireWriteAccess } from '../../middleware/rbac.middleware.js'
import { authRoutes } from './auth.routes.js'

export function portalRoutes(settings) {
  const portal = Router()
  const signedIn = requireAuth(settings)

  const admin = Router()
  const verifier = Router()

  portal.use('/auth', authRoutes(settings))
  // The UI's Admin is super_admin and its Verifier is admin.
  portal.use('/admin', signedIn, requireRole('super_admin'), requireWriteAccess, admin)
  portal.use('/verifier', signedIn, requireRole('admin'), requireWriteAccess, verifier)

  return portal
}
