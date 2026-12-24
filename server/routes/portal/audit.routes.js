// The activity log. Read only: there is no route that changes an entry.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { validateQuery } from '../../middleware/validate.middleware.js'
import { listAuditLogs } from '../../services/audit.service.js'

const filters = z.strictObject({
  actorId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  action: z.string().max(100).optional(),
  targetType: z.string().max(50).optional(),
  dateFrom: z.iso.date().optional(),
  dateTo: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export function auditRoutes() {
  const router = Router()
  router.get('/', validateQuery(filters), handle(async (req, res) => {
    res.json(await listAuditLogs(req.filters))
  }))
  return router
}
