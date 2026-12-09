import { valkey } from './common-service/cache/service/index.js'
import { db } from './common-service/db/service/index.js'
import { logger } from './common-service/logger/service/index.js'
import { config } from './config/index.js'
import { app, stopAccepting } from './src/app.js'
import { startPurgeSchedule } from './src/routes/v1/backup/service/index.js'

const SHUTDOWN_MS = 10000

const server = Bun.serve({ port: config.PORT, fetch: app.fetch, idleTimeout: 120 })
logger.info({ port: server.port }, 'api listening')
const purging = startPurgeSchedule()
let stopping = null

async function close() {
  clearInterval(purging)
  stopAccepting()
  await server.stop()
  await db.$disconnect()
  valkey.close()
}

function shutdown(signal) {
  if (stopping) return stopping
  logger.info({ signal }, 'shutting down')
  const deadline = Bun.sleep(SHUTDOWN_MS).then(() => logger.warn('shutdown deadline passed'))
  const code = signal === 'uncaughtException' ? 1 : 0
  stopping = Promise.race([close(), deadline]).finally(() => process.exit(code))
  return stopping
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
process.on('unhandledRejection', (error) => logger.error({ err: error }, 'unhandled rejection'))
process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'uncaught exception')
  shutdown('uncaughtException')
})
