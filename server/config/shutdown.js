// Closes the HTTP server and database on Ctrl+C or a stop signal.
import { disconnectDb } from './db.js'

export function registerShutdown({ server, disconnect = disconnectDb, processRef = process }) {
  let stopping = false
  const stop = () => {
    if (stopping) return
    stopping = true
    server.close(async () => {
      try {
        await disconnect()
        processRef.exit(0)
      } catch (error) {
        console.error(`Shutdown failed: ${error.message}`)
        processRef.exit(1)
      }
    })
  }
  processRef.on('SIGINT', stop)
  processRef.on('SIGTERM', stop)
}
