// /api/public: read only, no sign-in, answered from the live version.
import { Router } from 'express'
import { z } from 'zod'
import { AppError, handle } from '../middleware/error.middleware.js'
import { limitPublic } from '../middleware/rateLimit.middleware.js'
import { validateQuery } from '../middleware/validate.middleware.js'
import { PLANT_PARTS } from '../models/shared.js'
import * as catalog from '../services/public-catalog.service.js'

const text = z.string().trim().max(100)
const flag = z.enum(['true', 'false']).transform(value => value === 'true')
const paging = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}

// "minLng,minLat,maxLng,maxLat"
const bbox = z.string().transform(value => value.split(',').map(part => (part.trim() ? Number(part) : NaN)))
  .refine(box => box.length === 4 && box.every(Number.isFinite) &&
    box[0] >= -180 && box[2] <= 180 && box[1] >= -90 && box[3] <= 90 && box[0] <= box[2] && box[1] <= box[3],
  'Use minLng,minLat,maxLng,maxLat.')

// Unknown parameters are ignored, so a cache buster or a tracking tag does no harm.
const queries = {
  plants: z.object({
    q: text.optional(),
    toxic: flag.optional(),
    part: z.enum(PLANT_PARTS).optional(),
    province: text.optional(),
    sort: z.enum(['name', '-name', 'scientific']).default('name'),
    ...paging,
  }),
  pins: z.object({ plant: text.optional(), province: text.optional(), verified: flag.optional(), bbox: bbox.optional() }),
  provinces: z.object({ plant: text.optional() }),
  sources: z.object({ q: text.optional(), type: text.optional(), ...paging }),
}

export function publicRoutes(settings) {
  const router = Router()
  router.use(limitPublic(settings.publicPerMinute))
  router.use(handle(async (req, res, next) => {
    req.release = await catalog.liveRelease()
    // Checked again every time, so a new version or a rollback shows at once.
    res.set('Cache-Control', 'no-cache')
    if (req.release) res.set('X-GeoFlora-Release', req.release.version)
    next()
  }))

  const read = (path, answer, ...checks) => router.get(path, ...checks, handle(async (req, res) => {
    res.json(await answer(req))
  }))

  read('/release', req => ({ release: catalog.releaseInfo(req.release) }))
  read('/plants', req => catalog.listPlants(req.release, req.filters), validateQuery(queries.plants))
  read('/plants/:slug', async req => {
    const plant = await catalog.getPlant(req.release, req.params.slug)
    if (!plant) throw new AppError(404, 'NOT_FOUND', 'That plant is not published.')
    return plant
  })
  read('/map/pins', req => catalog.listPins(req.release, req.filters), validateQuery(queries.pins))
  read('/map/provinces', req => catalog.provinceSummary(req.release, req.filters), validateQuery(queries.provinces))
  read('/provinces', () => catalog.listProvinces())
  read('/sources', req => catalog.listSources(req.release, req.filters), validateQuery(queries.sources))
  read('/settings/warnings', req => catalog.listWarnings(req.release))

  return router
}
