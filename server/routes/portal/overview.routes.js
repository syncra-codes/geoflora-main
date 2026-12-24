// Dashboards, review queues and the Verifier's history. All read only.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { validateQuery } from '../../middleware/validate.middleware.js'
import { adminDashboard, verifierDashboard } from '../../services/dashboard.service.js'
import { historyCsv, historyPage } from '../../services/history.service.js'
import { adminQueue, verifierQueue } from '../../services/queue.service.js'
import { flag, paging, short } from './fields.js'

const order = z.enum(['oldest', 'newest', 'plant']).default('oldest')
const adminFilters = z.strictObject({
  view: z.enum(['catalog', 'gis']),
  q: short.optional(),
  stage: z.enum(['in_admin_review', 'changes_requested', 'in_verifier_review', 'approved']).optional(),
  sort: order,
  ...paging,
})
const verifierFilters = z.strictObject({
  view: z.enum(['catalog', 'gis', 'sightings', 'admin']),
  q: short.optional(),
  toxic: flag.optional(),
  sourceType: z.enum(['GBIF', 'iNaturalist', 'Excel', 'Manual', 'Sighting']).optional(),
  sort: order,
  ...paging,
})
const historyFilters = z.strictObject({
  q: short.optional(),
  decision: z.enum(
    ['approved', 'changes_requested', 'rejected', 'flagged', 'kept_unverified', 'name_decided', 'deferred']).optional(),
  format: z.enum(['json', 'csv']).default('json'),
  ...paging,
})

export function adminOverviewRoutes() {
  const router = Router()

  router.get('/dashboard', handle(async (_req, res) => {
    res.json(await adminDashboard())
  }))
  router.get('/review-queue', validateQuery(adminFilters), handle(async (req, res) => {
    res.json(await adminQueue(req.filters))
  }))

  return router
}

export function verifierOverviewRoutes() {
  const router = Router()

  router.get('/dashboard', handle(async (req, res) => {
    res.json(await verifierDashboard(req.auth.user))
  }))
  router.get('/queue', validateQuery(verifierFilters), handle(async (req, res) => {
    res.json(await verifierQueue(req.filters))
  }))
  router.get('/history', validateQuery(historyFilters), handle(async (req, res) => {
    const { format, page, limit, ...filters } = req.filters
    if (format === 'csv') {
      return res.attachment('review-history.csv').type('text/csv').send(await historyCsv(filters))
    }
    res.json(await historyPage({ page, limit, ...filters }))
  }))

  return router
}
