import { config } from '../../../config/index.js'
import { logger } from '../../logger/service/index.js'

export const valkey = new Bun.RedisClient(config.VALKEY_URL)

export async function countThisMinute(name, now = Date.now()) {
  const key = `${name}:${Math.floor(now / 60000)}`
  try {
    await valkey.send('SET', [key, '0', 'EX', '60', 'NX'])
    return await valkey.incr(key)
  } catch (error) {
    logger.warn({ err: error, name }, 'per-minute counter unavailable')
    return 0
  }
}
