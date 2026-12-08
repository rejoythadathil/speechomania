import { ENDED } from '../constants/index.js'

export function sessionExpired({ signedInAt, now, mark, idleMinutes, maxHours }) {
  if (mark === ENDED) return true
  if (now - signedInAt > maxHours * 3600000) return true
  return !mark && now - signedInAt > idleMinutes * 60000
}

export const expiresAt = (signedInAt, maxHours) => new Date(signedInAt + maxHours * 3600000)
