const KEEP_OPEN_MS = 5 * 60000

export function sessionCheck({ now, active, endsAt, idleMs, lastCall }) {
  if (now >= endsAt) return 'ended'
  if (now - active >= idleMs) return 'idle'
  if (active > lastCall && now - lastCall >= Math.min(KEEP_OPEN_MS, idleMs / 2)) return 'ping'
  return null
}

export const latest = (...times) => Math.max(...times.map((time) => Number(time) || 0))
