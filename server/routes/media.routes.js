// GET /api/media/:fileId. Published files are open; the rest need a signed-in person.
import { basename } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Router } from 'express'
import { signedInUser } from '../middleware/auth.middleware.js'
import { AppError, handle } from '../middleware/error.middleware.js'
import { canView, findFile, openFile } from '../services/media.service.js'

export function mediaRoutes(settings) {
  const router = Router()

  router.get('/:fileId', handle(async (req, res) => {
    const file = await findFile(req.params.fileId)
    const open = file?.metadata.visibility === 'public'
    const user = file && !open ? await signedInUser(req, settings) : null
    // The same answer for a missing file and a private one.
    if (!file || !canView(file, user)) throw new AppError(404, 'NOT_FOUND', 'That file does not exist.')

    res.set({
      // A stored file never changes, but who may see a private one can.
      'Cache-Control': open ? 'public, max-age=31536000, immutable' : 'private, no-store',
      'Cross-Origin-Resource-Policy': open ? 'cross-origin' : 'same-origin',
      'Content-Type': file.metadata.contentType,
      ETag: `"${file._id}"`,
    })
    if (file.metadata.contentType === 'application/pdf') res.attachment(basename(file.filename))
    if (req.fresh) return res.status(304).end()

    res.set('Content-Length', String(file.length))
    try {
      await pipeline(openFile(file._id), res)
    } catch (error) {
      // The browser gave up part way.
      if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') throw error
    }
  }))

  return router
}
