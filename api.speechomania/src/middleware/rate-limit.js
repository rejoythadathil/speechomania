import { countThisMinute } from '../../common-service/cache/service/index.js'
import { config } from '../../config/index.js'
import { tooManyRequests } from '../../common-service/http/exception/index.js'

export function limit(perMinute, bucket) {
  return async (c, next) => {
    if ((await countThisMinute(`rate:${bucket}:${c.get('ip') ?? 'unknown'}`)) > perMinute)
      throw tooManyRequests()
    await next()
  }
}

export const rateLimit = limit(config.RATE_LIMIT_PER_MINUTE, 'all')
export const publicLimit = limit(config.PUBLIC_RATE_LIMIT_PER_MINUTE, 'public')
