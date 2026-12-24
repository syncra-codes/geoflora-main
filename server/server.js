// Connects to MongoDB, then starts the API.
import { app } from './app.js'
import { connectDb } from './config/db.js'
import { config, requireConfig } from './config/index.js'
import { registerShutdown } from './config/shutdown.js'
import { createMailer } from './services/email.service.js'

function fail(message) {
  console.error(message)
  process.exit(1)
}

try {
  requireConfig(config, ['mongodbUri', 'jwtAccessSecret', 'jwtRefreshSecret'])
  await connectDb(config.mongodbUri)
} catch (error) {
  fail(`GeoFlora API did not start. ${error.message}`)
}

const server = app.listen(config.port, () => console.log(`GeoFlora API running on port ${config.port}`))
server.on('error', error => fail(`Cannot listen on port ${config.port} (${error.code}). Set PORT in server/.env.`))

registerShutdown({ server })

// Emails that wait, such as ones a Verifier can still take back.
createMailer(config).startSending()
