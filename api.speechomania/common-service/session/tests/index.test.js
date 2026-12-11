import { describe, expect, test } from 'bun:test'
import { call, makeUser } from '../../../test/helpers.js'
import { roleExpired, sessionInfo, touchSession } from '../service/index.js'
import { maxHoursFor, sessionExpired } from '../utils/index.js'

const limits = { idleMinutes: 30, maxHours: 12 }
const now = Date.parse('2026-12-08T12:00:00Z')
const ago = (minutes) => now - minutes * 60000

describe('session rules', () => {
  test('admins get a shorter maximum session than everyone else', () => {
    const caps = { maxHours: 12, adminMaxHours: 8 }
    expect(maxHoursFor('admin', caps)).toBe(8)
    expect(maxHoursFor('mentor', caps)).toBe(12)
    expect(maxHoursFor('parent', caps)).toBe(12)
    expect(maxHoursFor('admin', { maxHours: 6, adminMaxHours: 8 })).toBe(6)
    expect(roleExpired('admin', ago(9 * 60), now)).toBe(true)
    expect(roleExpired('mentor', ago(9 * 60), now)).toBe(false)
    expect(roleExpired('admin', ago(7 * 60), now)).toBe(false)
    const signedInAt = ago(0)
    expect(sessionInfo(signedInAt, 'admin').expires_at.getTime() - signedInAt).toBe(8 * 3600000)
    expect(sessionInfo(signedInAt, 'parent').expires_at.getTime() - signedInAt).toBe(12 * 3600000)
  })

  test('a fresh sign-in is open before it has been seen', () => {
    expect(sessionExpired({ signedInAt: ago(2), now, mark: null, ...limits })).toBe(false)
  })

  test('an unseen session closes once it has been idle too long', () => {
    expect(sessionExpired({ signedInAt: ago(31), now, mark: null, ...limits })).toBe(true)
    expect(sessionExpired({ signedInAt: ago(31), now, mark: 'active', ...limits })).toBe(false)
  })

  test('every session closes after the maximum length, however active', () => {
    expect(sessionExpired({ signedInAt: ago(12 * 60 + 1), now, mark: 'active', ...limits })).toBe(
      true
    )
  })

  test('a signed-out session stays closed', () => {
    expect(sessionExpired({ signedInAt: ago(1), now, mark: 'ended', ...limits })).toBe(true)
  })
})

describe('session store', () => {
  test('a session left idle is refused and activity keeps it open', async () => {
    const uid = `idle-${crypto.randomUUID()}`
    const signedInAt = Date.now() - 40 * 60000
    expect(await touchSession(uid, signedInAt)).toBe(false)
    const fresh = Date.now() - 60000
    expect(await touchSession(uid, fresh)).toBe(true)
    expect(await touchSession(uid, fresh, Date.now() + 40 * 60000)).toBe(true)
  })

  test('a new family signing up starts the session even after a long wait on the form', async () => {
    const uid = `new-${crypto.randomUUID()}`
    const signedInAt = Date.now() - 40 * 60000
    expect(await touchSession(uid, signedInAt)).toBe(false)
    expect(await touchSession(uid, signedInAt, Date.now(), true)).toBe(true)
    expect(await touchSession(uid, signedInAt)).toBe(true)
  })

  test('signing out closes the token straight away', async () => {
    const parent = await makeUser('parent')
    const me = await call(parent, 'GET', '/auth/me')
    expect(me.body.session.idle_minutes).toBe(30)
    expect(Date.parse(me.body.session.expires_at)).toBeGreaterThan(Date.now())
    expect((await call(parent, 'GET', '/auth/session')).status).toBe(200)
    expect((await call(parent, 'POST', '/auth/logout')).status).toBe(204)
    const after = await call(parent, 'GET', '/auth/me')
    expect(after.status).toBe(401)
    expect(after.body.error.details[0]).toEqual({ field: 'session', message: 'expired' })
  })
})
