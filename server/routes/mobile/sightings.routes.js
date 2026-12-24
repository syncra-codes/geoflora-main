// Sending a photo of a plant, and seeing what became of your own.
import { Router } from 'express'
import { z } from 'zod'
import { requireAppUser } from '../../middleware/auth.middleware.js'
import { readGps } from '../../middleware/exif.middleware.js'
import { handle } from '../../middleware/error.middleware.js'
import { limitSightings } from '../../middleware/rateLimit.middleware.js'
import { receiveFile } from '../../middleware/upload.middleware.js'
import { validate, validateQuery } from '../../middleware/validate.middleware.js'
import { listMine, submitSighting } from '../../services/app-sighting.service.js'
import { objectId, paging } from '../portal/fields.js'

// Form fields arrive as text. An empty one must not read as zero.
const degrees = limit => z.string().trim().min(1).pipe(z.coerce.number().min(-limit).max(limit)).optional()
// A day ahead, for a phone east of the server's clock.
const notAhead = date => date.getTime() <= Date.now() + 86_400_000

const sighting = z.object({
  reportedPlantName: z.string().trim().min(1).max(120),
  matchedPlantId: objectId.optional(),
  dateSeen: z.coerce.date().refine(notAhead, 'That date is still to come.'),
  lat: degrees(90),
  lng: degrees(180),
  namedPlace: z.string().trim().max(200).optional(),
  submitterNote: z.string().trim().max(500).optional(),
  // Made by the phone, so a retry on a weak connection is not saved twice.
  clientRef: z.string().regex(/^[\w-]{8,64}$/).optional(),
}).refine(fields => (fields.lat === undefined) === (fields.lng === undefined),
  { message: 'Send both lat and lng, or neither.', path: ['location'] })

export function appSightingRoutes(settings) {
  const router = Router()
  router.use(requireAppUser(settings))

  // The limits come before the upload, so a flood is turned away unread.
  router.post('/', limitSightings(settings.sightingLimits), receiveFile('photo', settings), readGps,
    validate(sighting), handle(async (req, res) => {
      const { created, receipt } = await submitSighting(req.auth.user, req.body, req.file, req.gps)
      res.status(created ? 201 : 200).json(receipt)
    }))
  router.get('/mine', validateQuery(z.object(paging)), handle(async (req, res) => {
    res.json(await listMine(req.auth.user, req.filters))
  }))

  return router
}
