// Staged imports from spreadsheets and from GBIF and iNaturalist, for Admins.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { receiveFile } from '../../middleware/upload.middleware.js'
import { validate, validateQuery } from '../../middleware/validate.middleware.js'
import { decideRows, getImport, listImports, stageOccurrences, stageUpload } from '../../services/import.service.js'
import { objectId, paging } from './fields.js'

export function importRoutes(settings) {
  const router = Router()
  const chosen = z.strictObject({ rowIds: z.array(objectId).min(1).max(settings.importMaxRows) })
  const run = z.strictObject({
    plantIds: z.array(objectId).min(1).max(100),
    sources: z.array(z.enum(['GBIF', 'iNaturalist'])).min(1).max(2),
  })

  router.get('/', validateQuery(z.strictObject(paging)), handle(async (req, res) => {
    res.json(await listImports(req.filters))
  }))
  router.post('/excel', receiveFile('file', settings, settings.importMaxBytes), handle(async (req, res) => {
    res.status(201).json(await stageUpload(req.auth.user, req.file, settings))
  }))
  router.post('/occurrences', validate(run), handle(async (req, res) => {
    res.status(201).json(await stageOccurrences(req.auth.user, req.body, settings))
  }))
  router.get('/:id', handle(async (req, res) => {
    res.json(await getImport(req.params.id))
  }))
  for (const [action, decision] of [['accept', 'accepted'], ['reject', 'rejected']]) {
    router.post(`/:id/${action}`, validate(chosen), handle(async (req, res) => {
      res.json(await decideRows(req.auth.user, req.params.id, decision, req.body.rowIds))
    }))
  }

  return router
}
