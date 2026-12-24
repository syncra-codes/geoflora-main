// Crowd sightings: the Admin's triage and the Verifier's decision.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { validate, validateQuery } from '../../middleware/validate.middleware.js'
import {
  getSighting, listSightings, matchSighting, plantSightingCounts, sightingCounts,
} from '../../services/sighting.service.js'
import { transition } from '../../services/workflow.service.js'
import { postComment } from './comments.js'
import { decisionFields, objectId, paging, short } from './fields.js'

const list = z.strictObject({
  q: short.optional(),
  status: z.enum(['submitted', 'returned', 'in_verifier_review', 'approved', 'kept_unverified', 'rejected']).optional(),
  provinceId: objectId.optional(),
  ...paging,
})
const match = z.strictObject({ matchedPlantId: objectId })
const triage = z.strictObject({
  decision: z.enum(['approve', 'return', 'reject']),
  checks: decisionFields.checks,
  note: z.string().max(2000).optional(),
  comment: decisionFields.comment,
})
const decision = z.strictObject({ decision: z.enum(['approve', 'keep_unverified', 'reject']), ...decisionFields })

export function adminSightingRoutes() {
  const router = Router()

  router.get('/', validateQuery(list), handle(async (req, res) => {
    res.json(await listSightings(req.filters))
  }))
  router.get('/:id', handle(async (req, res) => {
    res.json(await getSighting(req.params.id))
  }))
  router.patch('/:id', validate(match), handle(async (req, res) => {
    res.json(await matchSighting(req.auth.user, req.params.id, req.body.matchedPlantId))
  }))
  router.post('/:id/triage', validate(triage), handle(async (req, res) => {
    const { decision: action, note, ...rest } = req.body
    res.json(await transition(
      { type: 'sighting', id: req.params.id, action: `triage_${action}`, actor: req.auth.user, reason: note, ...rest }))
  }))
  router.post('/:id/comments', postComment('sighting', getSighting))

  return router
}

export function verifierSightingRoutes() {
  const router = Router()
  const seen = id => getSighting(id, { forVerifier: true })

  router.get('/', validateQuery(list), handle(async (req, res) => {
    res.json(await listSightings(req.filters, { forVerifier: true }))
  }))
  router.get('/counts', handle(async (_req, res) => {
    res.json(await sightingCounts())
  }))
  router.get('/counts/:plantId', handle(async (req, res) => {
    res.json(await plantSightingCounts(req.params.plantId))
  }))
  router.get('/:id', handle(async (req, res) => {
    res.json(await seen(req.params.id))
  }))
  router.post('/:id/decision', validate(decision), handle(async (req, res) => {
    const { decision: action, ...rest } = req.body
    res.json(await transition({ type: 'sighting', id: req.params.id, action, actor: req.auth.user, ...rest }))
  }))
  router.post('/:id/comments', postComment('sighting', seen))

  return router
}
