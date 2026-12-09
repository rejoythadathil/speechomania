import { expect, test } from 'bun:test'
import { latest, sessionCheck } from './session-check.js'

const now = Date.parse('2026-12-09T12:00:00Z')
const minutes = (count) => count * 60000
const base = { now, endsAt: now + minutes(60), idleMs: minutes(30), lastCall: now }

test('activity in another tab keeps this tab open', () => {
  const here = now - minutes(31)
  const otherTab = String(now - minutes(1))
  expect(sessionCheck({ ...base, active: here })).toBe('idle')
  expect(sessionCheck({ ...base, active: latest(here, otherTab) })).toBe(null)
  expect(latest(here, null)).toBe(here)
})

test('the session ends at its maximum length', () => {
  expect(sessionCheck({ ...base, active: now, endsAt: now })).toBe('ended')
})

test('a short idle limit pings before the server forgets the session', () => {
  const idleMs = minutes(5)
  const lastCall = now - minutes(3)
  expect(sessionCheck({ ...base, idleMs, active: now, lastCall })).toBe('ping')
  expect(sessionCheck({ ...base, active: now, lastCall })).toBe(null)
})
