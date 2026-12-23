// Express app. server.js connects the database and listens.
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { config } from './config/index.js'
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js'

export function createApp({ corsOrigins, trustProxy }) {
  const app = express()
  app.set('trust proxy', trustProxy)

  app.use(helmet())
  app.use(cors({ origin: corsOrigins, credentials: true }))
  app.use(express.json({ limit: '1mb' }))

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'geoflora-api' })
  })

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}

export const app = createApp(config)

export default app
