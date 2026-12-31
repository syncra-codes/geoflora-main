// What the Verifier can look up and never change, and the names waiting for them.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { validate, validateQuery } from '../../middleware/validate.middleware.js'
import { WORKFLOW_STATUSES } from '../../models/shared.js'
import { applyName, decideName, listAdminNames, listNames } from '../../services/name.service.js'
import { getPlant, listPlants } from '../../services/plant.service.js'
import { listRecords } from '../../services/record.service.js'
import { listSources, sourceUsage } from '../../services/source.service.js'
import { flag, objectId, paging, short } from './fields.js'

const search = { q: short.optional(), ...paging }
const plants = z.strictObject({ status: z.enum(WORKFLOW_STATUSES).optional(), ...search })
const lookup = z.strictObject(search)

export function referenceRoutes() {
  const router = Router()

  router.get('/plants', validateQuery(plants), handle(async (req, res) => {
    res.json(await listPlants({ ...req.filters, sort: 'name' }))
  }))
  router.get('/plants/:id', handle(async (req, res) => {
    res.json(await getPlant(req.params.id))
  }))
  router.get('/locations', validateQuery(lookup), handle(async (req, res) => {
    res.json(await listRecords(req.filters))
  }))
  router.get('/sources', validateQuery(lookup), handle(async (req, res) => {
    res.json(await listSources(req.filters))
  }))
  router.get('/sources/:id/usage', handle(async (req, res) => {
    res.json(await sourceUsage(req.params.id))
  }))

  return router
}

const names = z.strictObject({ status: z.enum(['open', 'decided']).optional(), ...paging })
const decision = z.strictObject({
  option: z.enum(['different_species', 'corrected_spelling', 'keep', 'cannot_decide']),
  correctedName: short.optional(),
  reason: z.string().trim().min(1).max(500),
  // Only web links: the screen shows it as one.
  link: z.union([z.literal(''), z.string().trim().max(500).regex(/^https?:\/\/\S+$/i)]).optional(),
})

export function nameRoutes() {
  const router = Router()

  router.get('/', validateQuery(names), handle(async (req, res) => {
    res.json(await listNames(req.filters))
  }))
  router.post('/:id/decision', validate(decision), handle(async (req, res) => {
    res.json(await decideName(req.auth.user, req.params.id, req.body))
  }))

  return router
}

const adminNames = z.strictObject({ applied: flag.optional(), ...paging })
const apply = z.strictObject({
  plantId: objectId,
  listAsLocalName: z.boolean().default(false),
})

export function adminNameRoutes() {
  const router = Router()

  router.get('/', validateQuery(adminNames), handle(async (req, res) => {
    res.json(await listAdminNames(req.filters))
  }))
  router.post('/:id/apply', validate(apply), handle(async (req, res) => {
    res.json(await applyName(req.auth.user, req.params.id, req.body))
  }))

  return router
}
