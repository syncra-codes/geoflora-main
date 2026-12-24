// /api/mobile: everything the phone app calls.
import { Router } from 'express'
import { z } from 'zod'
import { requireAppUser } from '../../middleware/auth.middleware.js'
import { handle } from '../../middleware/error.middleware.js'
import { limitPublic } from '../../middleware/rateLimit.middleware.js'
import { validateQuery } from '../../middleware/validate.middleware.js'
import * as catalog from '../../services/public-catalog.service.js'
import { listSaved, removeSaved, savePlant } from '../../services/saved-plant.service.js'
import { appAuthRoutes } from './auth.routes.js'
import { appSightingRoutes } from './sightings.routes.js'

const sync = z.object({ sinceVersion: z.string().max(50).optional() })

// Public, like the website: the published catalog names nobody.
function catalogRoutes(settings) {
  const router = Router()
  router.use(limitPublic(settings.publicPerMinute))
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-cache')
    next()
  })

  router.get('/version', handle(async (_req, res) => {
    res.json(await catalog.catalogVersion(await catalog.liveRelease()))
  }))
  router.get('/sync', validateQuery(sync), handle(async (req, res) => {
    const release = await catalog.liveRelease()
    if (release) {
      res.set('ETag', `"release-${release.version}"`)
      // The phone already has this one, so nothing is built.
      if (req.fresh) return res.status(304).end()
      if (req.filters.sinceVersion === release.version) return res.json({ version: release.version, upToDate: true })
    }
    res.json(await catalog.catalogSnapshot(release))
  }))

  return router
}

function savedPlantRoutes(settings) {
  const router = Router()
  router.use(requireAppUser(settings))

  router.get('/', handle(async (req, res) => {
    res.json(await listSaved(req.auth.user))
  }))
  router.put('/:plantId', handle(async (req, res) => {
    res.json(await savePlant(req.auth.user, req.params.plantId))
  }))
  router.delete('/:plantId', handle(async (req, res) => {
    await removeSaved(req.auth.user, req.params.plantId)
    res.status(204).end()
  }))

  return router
}

export function mobileRoutes(settings) {
  const router = Router()
  router.use('/auth', appAuthRoutes(settings))
  router.use('/catalog', catalogRoutes(settings))
  router.use('/saved-plants', savedPlantRoutes(settings))
  router.use('/sightings', appSightingRoutes(settings))
  return router
}
