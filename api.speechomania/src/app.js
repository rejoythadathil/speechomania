import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { requestId } from 'hono/request-id'
import { secureHeaders } from 'hono/secure-headers'
import { valkey } from '../common-service/cache/service/index.js'
import { db } from '../common-service/db/service/index.js'
import { config } from '../config/index.js'
import { context } from './middleware/context.js'
import { onError } from './middleware/error.js'
import { rateLimit } from './middleware/rate-limit.js'
import { v1 } from './routes/v1/index.js'

const HEALTH_TIMEOUT_MS = 3000

let accepting = true

export const stopAccepting = () => {
  accepting = false
}

export const app = new Hono()
  .use(requestId({ headerName: '' }))
  .use(context)
  .use(secureHeaders({ strictTransportSecurity: false, xFrameOptions: 'DENY' }))
  .use(
    '/v1/*',
    cors({
      origin: config.corsOrigins,
      allowHeaders: ['Authorization', 'Content-Type'],
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      exposeHeaders: ['Content-Disposition'],
      maxAge: 600
    })
  )
  .use('/v1/*', async (c, next) => {
    await next()
    c.header('Cache-Control', 'no-store')
  })
  .use('/v1/*', bodyLimit({ maxSize: 1024 * 1024 }))
  .use('/v1/*', rateLimit)
  .get('/health', async (c) => {
    c.header('Cache-Control', 'no-store')
    if (!accepting) return c.json({ status: 'stopping' }, 503)
    const checks = Promise.all([db.users.findFirst({ select: { id: true } }), valkey.ping()])
    const late = Bun.sleep(HEALTH_TIMEOUT_MS).then(() =>
      Promise.reject(new Error('health timeout'))
    )
    try {
      await Promise.race([checks, late])
    } catch {
      return c.json({ status: 'unavailable' }, 503)
    }
    return c.json({ status: 'ok' })
  })
  .route('/v1', v1)
  .notFound((c) => c.json({ error: { message: 'Not found' } }, 404))
  .onError(onError)
