// The Verifier's view of entries and map records, and their decisions. There is no editing here.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { validate } from '../../middleware/validate.middleware.js'
import { notFound } from '../../services/content.js'
import { getPlant } from '../../services/plant.service.js'
import { duplicateRecords } from '../../services/queue.service.js'
import { changedSections } from '../../services/sections.js'
import { getRecord } from '../../services/record.service.js'
import { transition } from '../../services/workflow.service.js'
import { postComment } from './comments.js'
import { decisionFields } from './fields.js'

// Only what has been sent over: not drafts, nor what the Admin still has.
const wasSent = item => ['in_verifier_review', 'approved', 'published'].includes(item.status) ||
  (item.status === 'changes_requested' && item.returnedByRole === 'admin')

function reviewRoutes(type, read, decisions, announce) {
  const router = Router()
  const body = z.strictObject({ decision: z.enum(decisions), ...decisionFields })
  const sent = async id => {
    const item = await read(id)
    if (!wasSent(item)) throw notFound()
    return item
  }

  router.get('/:id', handle(async (req, res) => {
    const item = await sent(req.params.id)
    res.json(type === 'plant' ? { ...item, changedSections: await changedSections(item.id) } : item)
  }))
  router.post('/:id/decision', validate(body), handle(async (req, res) => {
    const { decision: action, ...rest } = req.body
    const result = await transition({ type, id: req.params.id, action, actor: req.auth.user, ...rest })
    await announce(type, result, req.auth.user)
    res.json(result)
  }))
  router.post('/:id/comments', postComment(type, sent))
  if (type === 'record') {
    router.get('/:id/duplicates', handle(async (req, res) => {
      await sent(req.params.id)
      res.json(await duplicateRecords(req.params.id))
    }))
  }

  return router
}

export const entryReviewRoutes = announce =>
  reviewRoutes('plant', getPlant, ['approve', 'request_changes', 'reject'], announce)
export const recordReviewRoutes = announce => reviewRoutes('record', getRecord, ['approve', 'flag'], announce)
