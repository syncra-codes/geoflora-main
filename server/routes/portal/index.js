// /api/portal. Every Admin and Verifier route added later sits behind these checks.
import { Router } from 'express'
import { requireAuth } from '../../middleware/auth.middleware.js'
import { requireRole, requireWriteAccess } from '../../middleware/rbac.middleware.js'
import { createMailer } from '../../services/email.service.js'
import { announcer } from '../../services/review-emails.js'
import { accountRoutes, credentialRequestRoutes } from './accounts.routes.js'
import { auditRoutes } from './audit.routes.js'
import { authRoutes } from './auth.routes.js'
import { decisionRoutes } from './decisions.routes.js'
import { importRoutes } from './imports.routes.js'
import { adminOverviewRoutes, verifierOverviewRoutes } from './overview.routes.js'
import { plantRoutes } from './plants.routes.js'
import { mapRoutes, recordRoutes } from './records.routes.js'
import { notificationRoutes } from './notifications.routes.js'
import { adminNameRoutes, nameRoutes, referenceRoutes } from './reference.routes.js'
import { releaseRoutes } from './releases.routes.js'
import { entryReviewRoutes, recordReviewRoutes } from './review.routes.js'
import { adminSightingRoutes, verifierSightingRoutes } from './sightings.routes.js'
import { sourceRoutes, warningRoutes } from './sources.routes.js'

export function portalRoutes(settings) {
  const portal = Router()
  const signedIn = requireAuth(settings)
  const mail = createMailer(settings)
  const announce = announcer(mail, settings)

  const admin = Router()
  const verifier = Router()

  admin.use('/accounts', accountRoutes(settings, mail))
  admin.use('/credential-requests', credentialRequestRoutes(mail))
  admin.use('/notifications', notificationRoutes(settings, mail))
  admin.use('/audit-logs', auditRoutes())
  admin.use('/plants', plantRoutes(settings, announce))
  admin.use('/sources', sourceRoutes())
  admin.use('/settings/warnings', warningRoutes())
  admin.use('/records', recordRoutes(announce))
  admin.use('/releases', releaseRoutes())
  admin.use('/sightings', adminSightingRoutes())
  admin.use('/imports', importRoutes(settings))
  admin.use('/names', adminNameRoutes())
  admin.use(mapRoutes())
  admin.use(adminOverviewRoutes())
  verifier.use('/entries', entryReviewRoutes(announce))
  verifier.use('/records', recordReviewRoutes(announce))
  verifier.use('/sightings', verifierSightingRoutes())
  verifier.use('/names', nameRoutes())
  verifier.use('/reference', referenceRoutes())
  verifier.use('/decisions', decisionRoutes())
  verifier.use(verifierOverviewRoutes())

  portal.use('/auth', authRoutes(settings, mail))
  // The UI's Admin is super_admin and its Verifier is admin.
  portal.use('/admin', signedIn, requireRole('super_admin'), requireWriteAccess, admin)
  portal.use('/verifier', signedIn, requireRole('admin'), requireWriteAccess, verifier)

  return portal
}
