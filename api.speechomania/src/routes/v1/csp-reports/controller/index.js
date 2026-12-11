import { logger } from '../../../../../common-service/logger/service/index.js'
import { cspViolation } from '../utils/index.js'

export async function report(c) {
  const found = cspViolation(await c.req.json().catch(() => null))
  if (found) logger.warn({ csp: found }, 'content security policy violation')
  return c.body(null, 204)
}
