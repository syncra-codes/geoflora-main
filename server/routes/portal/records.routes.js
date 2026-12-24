// Map records and the province list, for Admins.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { validate, validateQuery } from '../../middleware/validate.middleware.js'
import { WORKFLOW_STATUSES } from '../../models/shared.js'
import {
  createRecord, getRecord, listRecords, mapPlants, provinceList, removeRecord, updateRecord,
} from '../../services/record.service.js'
import { transition } from '../../services/workflow.service.js'
import { postComment } from './comments.js'
import { decisionFields, long, objectId, paging, short } from './fields.js'

// The province is not accepted: it always comes from the point. Neither is the verification mark.
const record = z.strictObject({
  plantId: objectId,
  location: z.strictObject({
    type: z.literal('Point'),
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  }),
  coordinateUncertaintyM: z.number().min(0).max(1_000_000).nullable(),
  municipality: short,
  barangay: short,
  namedPlace: short,
  sourceLabel: short.min(1),
  sourceId: objectId.nullable(),
  datasetKey: short,
  datasetTitle: short,
  datasetUrl: long.max(1000),
  license: short,
  confidenceNote: long.max(500),
  observationYear: z.number().int().min(1500).max(2100).nullable(),
  confidence: z.enum(['low', 'medium', 'high']).nullable(),
}).partial()
const newRecord = record.required({ plantId: true, location: true, sourceLabel: true })

const list = z.strictObject({
  plantId: objectId.optional(),
  provinceId: objectId.optional(),
  status: z.enum(WORKFLOW_STATUSES).optional(),
  ...paging,
})
const plantSearch = z.strictObject({ q: short.optional(), ...paging })
const step = z.strictObject({
  action: z.enum(['submit', 'send_to_verifier', 'return_with_notes', 'resubmit', 'reopen']),
  ...decisionFields,
})

export function recordRoutes(announce) {
  const router = Router()

  router.get('/', validateQuery(list), handle(async (req, res) => {
    res.json(await listRecords(req.filters))
  }))
  router.post('/', validate(newRecord), handle(async (req, res) => {
    res.status(201).json(await createRecord(req.auth.user, req.body))
  }))
  router.get('/:id', handle(async (req, res) => {
    res.json(await getRecord(req.params.id))
  }))
  router.patch('/:id', validate(record), handle(async (req, res) => {
    res.json(await updateRecord(req.auth.user, req.params.id, req.body))
  }))
  router.delete('/:id', handle(async (req, res) => {
    await removeRecord(req.auth.user, req.params.id)
    res.status(204).end()
  }))
  router.post('/:id/transitions', validate(step), handle(async (req, res) => {
    const result = await transition({ type: 'record', id: req.params.id, actor: req.auth.user, ...req.body })
    await announce('record', result, req.auth.user)
    res.json(result)
  }))
  router.post('/:id/comments', postComment('record', getRecord))

  return router
}

export function mapRoutes() {
  const router = Router()

  router.get('/provinces', handle(async (_req, res) => {
    res.json(await provinceList())
  }))
  router.get('/gis/plants', validateQuery(plantSearch), handle(async (req, res) => {
    res.json(await mapPlants(req.filters))
  }))

  return router
}
