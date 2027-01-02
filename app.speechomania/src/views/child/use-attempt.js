import { useCallback, useRef } from 'react'
import { auth } from '@/services/firebase.js'
import { progress } from '@/services/game-sync.js'

function pointer(key, id) {
  try {
    if (id === undefined) return sessionStorage.getItem(key)
    if (id) sessionStorage.setItem(key, id)
    else sessionStorage.removeItem(key)
  } catch {
    return null
  }
}

export function useAttempt(start, child, activity) {
  const attempt = useRef(null)
  const open = useCallback(async () => {
    const owner = auth.currentUser?.uid
    if (!owner) throw new Error('Please sign in again.')
    const key = JSON.stringify(['speechomania-play', owner, child, activity])
    const id = pointer(key)
    const row = id && (await progress.read({ owner, child, id }).catch(() => null))
    if (auth.currentUser?.uid !== owner) throw new Error('Please sign in again.')
    const resume = row?.checkpoint
    const scope = { owner, child, id: resume ? id : (await start()).id }
    attempt.current = { scope, key, events: resume?.answers ?? [] }
    pointer(key, scope.id)
    return resume
  }, [start, child, activity])
  const send = useCallback(async (body, checkpoint) => {
    const current = attempt.current
    const { scope, key } = current
    current.events = [...current.events, ...body.events]
    const result = await progress.save(scope, body, checkpoint, current.events)
    if (body.completed && pointer(key) === scope.id) pointer(key, null)
    return result
  }, [])
  return { open, send }
}
