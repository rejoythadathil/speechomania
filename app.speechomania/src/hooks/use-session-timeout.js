import { useEffect } from 'react'
import { api, lastApiCall } from '@/services/api.js'

const ACTIVITY = ['pointerdown', 'keydown', 'wheel', 'touchstart']
const CHECK_MS = 30000
const KEEP_OPEN_MS = 5 * 60000

export function useSessionTimeout(session, end) {
  useEffect(() => {
    if (!session) return undefined
    const idleMs = session.idle_minutes * 60000
    const endsAt = Date.parse(session.expires_at)
    let active = Date.now()
    const seen = () => {
      active = Date.now()
    }
    const check = () => {
      const now = Date.now()
      if (now >= endsAt) end('Your session has ended. Sign in again.')
      else if (now - active >= idleMs) {
        end(`You were signed out after ${session.idle_minutes} minutes without activity.`)
      } else if (active > lastApiCall() && now - lastApiCall() >= KEEP_OPEN_MS) {
        api('/auth/session').catch(() => null)
      }
    }
    for (const name of ACTIVITY) window.addEventListener(name, seen, { passive: true })
    const timer = setInterval(check, CHECK_MS)
    return () => {
      clearInterval(timer)
      for (const name of ACTIVITY) window.removeEventListener(name, seen)
    }
  }, [session, end])
}
