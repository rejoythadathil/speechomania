import { useEffect } from 'react'
import { latest, sessionCheck } from '@/hooks/session-check.js'
import { api, lastApiCall } from '@/services/api.js'

const ACTIVITY = ['pointerdown', 'keydown', 'wheel', 'touchstart']
const CHECK_MS = 30000
const SHARE_MS = 5000
const ACTIVE_KEY = 'speechomania:active'

const stored = () => {
  try {
    return localStorage.getItem(ACTIVE_KEY)
  } catch {
    return null
  }
}

const share = (time) => {
  try {
    localStorage.setItem(ACTIVE_KEY, String(time))
  } catch {
    return
  }
}

export function useSessionTimeout(session, end) {
  useEffect(() => {
    if (!session) return undefined
    const idleMs = session.idle_minutes * 60000
    const endsAt = Date.parse(session.expires_at)
    let active = Date.now()
    let shared = 0
    share(active)
    const seen = () => {
      active = Date.now()
      if (active - shared < SHARE_MS) return
      shared = active
      share(active)
    }
    const check = () => {
      const result = sessionCheck({
        now: Date.now(),
        active: latest(active, stored()),
        endsAt,
        idleMs,
        lastCall: lastApiCall()
      })
      if (result === 'ended') end('Your session has ended. Sign in again.')
      if (result === 'idle')
        end(`You were signed out after ${session.idle_minutes} minutes without activity.`)
      if (result === 'ping') api('/auth/session').catch(() => null)
    }
    for (const name of ACTIVITY) window.addEventListener(name, seen, { passive: true })
    const timer = setInterval(check, CHECK_MS)
    return () => {
      clearInterval(timer)
      for (const name of ACTIVITY) window.removeEventListener(name, seen)
    }
  }, [session, end])
}
