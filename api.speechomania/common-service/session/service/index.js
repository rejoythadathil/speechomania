import { config } from '../../../config/index.js'
import { valkey } from '../../cache/service/index.js'
import { logger } from '../../logger/service/index.js'
import { ACTIVE, ENDED, SESSION_PREFIX } from '../constants/index.js'
import { expiresAt, maxHoursFor, sessionExpired } from '../utils/index.js'

const limits = {
  idleMinutes: config.SESSION_IDLE_MINUTES,
  maxHours: config.SESSION_MAX_HOURS,
  adminMaxHours: config.ADMIN_SESSION_MAX_HOURS
}
const keyOf = (uid, signedInAt) => `${SESSION_PREFIX}:${uid}:${signedInAt}`

export async function touchSession(uid, signedInAt, now = Date.now(), starting = false) {
  const key = keyOf(uid, signedInAt)
  let mark = ACTIVE
  try {
    mark = await valkey.get(key)
  } catch (error) {
    logger.warn({ err: error }, 'session store unavailable')
  }
  if (sessionExpired({ signedInAt, now, mark: starting ? (mark ?? ACTIVE) : mark, ...limits }))
    return false
  try {
    await valkey.set(key, ACTIVE, 'EX', limits.idleMinutes * 60)
  } catch (error) {
    logger.warn({ err: error }, 'session store unavailable')
  }
  return true
}

export async function endSession(uid, signedInAt) {
  await valkey.set(keyOf(uid, signedInAt), ENDED, 'EX', limits.maxHours * 3600)
}

export const roleExpired = (role, signedInAt, now = Date.now()) =>
  now - signedInAt > maxHoursFor(role, limits) * 3600000

export const sessionInfo = (signedInAt, role) => ({
  idle_minutes: limits.idleMinutes,
  expires_at: expiresAt(signedInAt, maxHoursFor(role, limits))
})
