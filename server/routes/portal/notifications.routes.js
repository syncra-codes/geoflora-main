// The delivery log, and sending a failed email again.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { limitByUser } from '../../middleware/rateLimit.middleware.js'
import { validateQuery } from '../../middleware/validate.middleware.js'
import { listNotifications } from '../../services/email.service.js'
import { objectId, paging, short } from './fields.js'

const list = z.strictObject({
  status: z.enum(['queued', 'sent', 'failed']).optional(),
  type: short.optional(),
  targetId: objectId.optional(),
  ...paging,
})

export function notificationRoutes(settings, mail) {
  const router = Router()

  router.get('/', validateQuery(list), handle(async (req, res) => {
    res.json(await listNotifications(req.filters))
  }))
  router.post('/:id/retry', limitByUser(settings.rateLimits.retriesPerMinute), handle(async (req, res) => {
    res.json(await mail.retry(req.params.id))
  }))

  return router
}
