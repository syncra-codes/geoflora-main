// Undoing a Verifier's own decision, within the few seconds allowed.
import { Router } from 'express'
import { handle } from '../../middleware/error.middleware.js'
import { undoDecision } from '../../services/workflow.service.js'

export function decisionRoutes() {
  const router = Router()
  router.post('/:reviewId/undo', handle(async (req, res) => {
    res.json(await undoDecision({ actor: req.auth.user, reviewId: req.params.reviewId }))
  }))
  return router
}
