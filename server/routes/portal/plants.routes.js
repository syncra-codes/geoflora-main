// Catalog entries, for Admins.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { receiveFile } from '../../middleware/upload.middleware.js'
import { validate, validateQuery } from '../../middleware/validate.middleware.js'
import { PLANT_PARTS, WORKFLOW_STATUSES } from '../../models/shared.js'
import { invalid } from '../../services/content.js'
import { createPlant, findDuplicates, getPlant, listPlants, removePlantImage, setPlantImage, updatePlant } from '../../services/plant.service.js'
import { transition } from '../../services/workflow.service.js'
import { postComment } from './comments.js'
import { decisionFields, flag, long, objectId, paging, short } from './fields.js'

const CARE_FIELDS = ['planting', 'light', 'water', 'soil', 'maintenance', 'pests', 'harvest', 'leaves', 'fruit']
const parts = z.array(z.enum(PLANT_PARTS)).max(PLANT_PARTS.length)
const names = z.array(short).max(30)

const fields = z.strictObject({
  englishName: short,
  tagalogName: short,
  scientificName: short,
  scientificSynonyms: names,
  family: short,
  localNames: names,
  summary: short.max(160),
  description: long,
  habitat: long,
  season: short,
  partsUsed: parts,
  cultivation: z.strictObject(Object.fromEntries(CARE_FIELDS.map(field => [field, long.optional()]))),
  reportedUses: long,
  preparationNotes: long,
  isToxic: z.boolean().nullable(),
  toxicParts: parts,
  toxicWarningText: long,
  cautions: long,
  imageCredit: short,
  imageLicense: short,
  sourceLinks: z.array(z.strictObject({
    section: z.enum(['basic', 'overview', 'care', 'uses', 'safety']),
    sourceId: objectId,
    locator: short.optional(),
  })).max(100),
  versionNote: long,
}).partial()

const list = z.strictObject({
  q: short.optional(),
  status: z.enum(WORKFLOW_STATUSES).optional(),
  toxic: flag.optional(),
  completeness: z.enum(['complete', 'incomplete']).optional(),
  hasSources: flag.optional(),
  sort: z.enum(['recent', 'name', '-name']).default('recent'),
  ...paging,
})
const duplicates = z.strictObject({ english: short.optional(), scientific: short.optional() })
const step = z.strictObject({
  action: z.enum(['submit', 'send_to_verifier', 'return_with_notes', 'resubmit', 'reopen']),
  ...decisionFields,
})
const credit = z.strictObject({ imageCredit: short.optional(), imageLicense: short.optional() })

export function plantRoutes(settings, announce) {
  const router = Router()

  router.get('/', validateQuery(list), handle(async (req, res) => {
    res.json(await listPlants(req.filters))
  }))
  router.get('/duplicates', validateQuery(duplicates), handle(async (req, res) => {
    res.json(await findDuplicates(req.filters))
  }))
  router.post('/', validate(fields), handle(async (req, res) => {
    res.status(201).json(await createPlant(req.auth.user, req.body))
  }))
  router.get('/:id', handle(async (req, res) => {
    res.json(await getPlant(req.params.id))
  }))
  router.patch('/:id', validate(fields), handle(async (req, res) => {
    res.json(await updatePlant(req.auth.user, req.params.id, req.body))
  }))
  router.post('/:id/transitions', validate(step), handle(async (req, res) => {
    const result = await transition({ type: 'plant', id: req.params.id, actor: req.auth.user, ...req.body })
    await announce('plant', result, req.auth.user)
    res.json(result)
  }))
  router.post('/:id/comments', postComment('plant', getPlant))
  router.post('/:id/image', receiveFile('image', settings), handle(async (req, res) => {
    const form = credit.safeParse(req.body ?? {})
    if (!req.file) throw invalid('image', 'Choose a picture.')
    if (!form.success) throw invalid('imageCredit', 'Keep the credit and licence under 200 characters.')
    res.json(await setPlantImage(req.auth.user, req.params.id, req.file.buffer, form.data))
  }))
  router.delete('/:id/image', handle(async (req, res) => {
    res.json(await removePlantImage(req.auth.user, req.params.id))
  }))

  return router
}
