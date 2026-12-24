// Express app. server.js connects the database and listens.
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { config } from './config/index.js'
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js'
import { mediaRoutes } from './routes/media.routes.js'
import { mobileRoutes } from './routes/mobile/index.js'
import { portalRoutes } from './routes/portal/index.js'
import { publicRoutes } from './routes/public.routes.js'

export function createApp(settings) {
  const { corsOrigins, trustProxy } = settings
  const app = express()
  app.set('trust proxy', trustProxy)

  app.use(helmet())
  app.use(cors({ origin: corsOrigins, credentials: true, exposedHeaders: ['X-GeoFlora-Release'] }))
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'geoflora-api' })
  })

  app.use('/api/public', publicRoutes(settings))
  app.use('/api/portal', portalRoutes(settings))
  app.use('/api/mobile', mobileRoutes(settings))
  app.use('/api/media', mediaRoutes(settings))

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}

export const app = createApp(config)

export default app
