// The sources library and the shared warning texts, for Admins.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { validate, validateQuery } from '../../middleware/validate.middleware.js'
import { PLANT_PARTS } from '../../models/shared.js'
import {
  createSource, deleteSource, getSource, listSources, reportProblem, sourceUsage, updateSource,
} from '../../services/source.service.js'
import { createWarning, listWarnings, updateWarning } from '../../services/warning.service.js'
import { long, paging, short } from './fields.js'

const type = z.enum(['Journal article', 'Dataset', 'Bulletin', 'Book', 'Other'])
const citation = z.strictObject({
  title: short.min(1).max(500),
  author: short,
  year: z.number().int().min(1500).max(2100),
  type,
  urlOrRef: long.max(1000),
  geographicOnly: z.boolean(),
})
const newSource = citation.partial().required({ title: true, type: true })
// A problem is only set through its own route, which needs a note.
const sourceEdit = citation.extend({ checkStatus: z.enum(['unchecked', 'checked']) }).partial()
const problem = z.strictObject({ note: z.string().trim().min(10).max(500) })
const list = z.strictObject({
  q: short.optional(),
  type: type.optional(),
  checkStatus: z.enum(['unchecked', 'checked', 'problem_found']).optional(),
  sort: z.enum(['updated', 'added', 'title', 'year']).default('updated'),
  ...paging,
})

const warning = z.strictObject({
  title: short.min(1),
  body: long.max(2000).min(1),
  type: z.enum(['toxicity', 'preparation', 'general']),
  appliesTo: z.array(z.enum(PLANT_PARTS)).max(PLANT_PARTS.length),
  severity: z.enum(['low', 'moderate', 'high']),
})
const newWarning = warning.partial().required({ title: true, body: true, type: true })

export function sourceRoutes() {
  const router = Router()

  router.get('/', validateQuery(list), handle(async (req, res) => {
    res.json(await listSources(req.filters))
  }))
  router.post('/', validate(newSource), handle(async (req, res) => {
    res.status(201).json(await createSource(req.auth.user, req.body))
  }))
  router.get('/:id', handle(async (req, res) => {
    res.json(await getSource(req.params.id))
  }))
  router.patch('/:id', validate(sourceEdit), handle(async (req, res) => {
    res.json(await updateSource(req.auth.user, req.params.id, req.body))
  }))
  router.delete('/:id', handle(async (req, res) => {
    await deleteSource(req.auth.user, req.params.id)
    res.status(204).end()
  }))
  router.get('/:id/usage', handle(async (req, res) => {
    res.json(await sourceUsage(req.params.id))
  }))
  router.post('/:id/report-problem', validate(problem), handle(async (req, res) => {
    res.json(await reportProblem(req.auth.user, req.params.id, req.body.note))
  }))

  return router
}

export function warningRoutes() {
  const router = Router()

  router.get('/', handle(async (_req, res) => {
    res.json(await listWarnings())
  }))
  router.post('/', validate(newWarning), handle(async (req, res) => {
    res.status(201).json(await createWarning(req.auth.user, req.body))
  }))
  router.patch('/:id', validate(warning.partial()), handle(async (req, res) => {
    res.json(await updateWarning(req.auth.user, req.params.id, req.body))
  }))

  return router
}
