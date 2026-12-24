// Publishing, rollback and version history, for Admins.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { validate, validateQuery } from '../../middleware/validate.middleware.js'
import {
  getRelease, listReleases, pendingChanges, publishRelease, rollbackRelease,
} from '../../services/release.service.js'

const page = z.strictObject({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})
// The service checks the form of the text fields, with messages the screens can show.
const publication = z.strictObject({
  version: z.string().max(100),
  changelog: z.string().max(2000),
  items: z.array(z.strictObject({
    type: z.enum(['plant', 'record']),
    id: z.string().regex(/^[a-f\d]{24}$/i),
  })).max(5000),
})
const rollback = z.strictObject({ reason: z.string().max(2000) })

export function releaseRoutes() {
  const router = Router()

  router.get('/', validateQuery(page), handle(async (req, res) => {
    res.json(await listReleases(req.filters))
  }))
  router.get('/pending', handle(async (req, res) => {
    res.json(await pendingChanges(req.auth.user))
  }))
  router.get('/:version', handle(async (req, res) => {
    res.json(await getRelease(req.params.version))
  }))
  router.post('/publish', validate(publication), handle(async (req, res) => {
    res.status(201).json(await publishRelease({ actor: req.auth.user, ...req.body }))
  }))
  router.post('/:version/rollback', validate(rollback), handle(async (req, res) => {
    res.json(await rollbackRelease({ actor: req.auth.user, version: req.params.version, reason: req.body.reason }))
  }))

  return router
}
