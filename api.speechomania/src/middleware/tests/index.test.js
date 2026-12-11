import { describe, expect, test } from 'bun:test'
import { Hono } from 'hono'
import { db } from '../../../common-service/db/service/index.js'
import { makeChild, makeUser } from '../../../test/helpers.js'
import { app } from '../../app.js'
import { onError } from '../error.js'
import { limit } from '../rate-limit.js'

describe('rate limits', () => {
  test('a bucket refuses requests past its limit per address', async () => {
    const bucket = `test-${crypto.randomUUID()}`
    const app = new Hono()
      .use(async (c, next) => {
        c.set('ip', c.req.header('x-ip'))
        await next()
      })
      .use(limit(2, bucket))
      .get('/', (c) => c.text('ok'))
      .onError(onError)
    const hit = (ip) => app.request('/', { headers: { 'x-ip': ip } })
    expect((await hit('10.0.0.1')).status).toBe(200)
    expect((await hit('10.0.0.1')).status).toBe(200)
    expect((await hit('10.0.0.1')).status).toBe(429)
    expect((await hit('10.0.0.2')).status).toBe(200)
  })
})

describe('request ids', () => {
  test('the server makes its own request id and ignores one sent by the client', async () => {
    const admin = await makeUser('admin')
    const parent = await makeUser('parent')
    const child = await makeChild(parent, admin)
    const forged = `forged-${crypto.randomUUID()}`
    const response = await app.request(`/v1/children/${child.id}`, {
      headers: { authorization: `Bearer ${admin.token}`, 'x-request-id': forged }
    })
    expect(response.status).toBe(200)
    const row = await db.audit_logs.findFirst({
      where: { action: 'child.viewed', entity_id: child.id },
      orderBy: { created_at: 'desc' },
      select: { request_id: true }
    })
    expect(row.request_id).toBeTruthy()
    expect(row.request_id).not.toBe(forged)
  })
})

describe('sign-in checks', () => {
  const me = (token) =>
    app.request('/v1/auth/me', { headers: { authorization: `Bearer ${token}` } })

  test('a missing or broken token is 401', async () => {
    expect((await app.request('/v1/auth/me')).status).toBe(401)
    expect((await me('not-a-token')).status).toBe(401)
  })

  test('a removed or disabled account is refused, an invited one becomes active and is audited', async () => {
    const removed = await makeUser('parent')
    await db.users.update({ where: { id: removed.id }, data: { deleted_at: new Date() } })
    expect((await me(removed.token)).status).toBe(403)

    const disabled = await makeUser('mentor')
    await db.users.update({ where: { id: disabled.id }, data: { status: 'disabled' } })
    const refused = await me(disabled.token)
    expect(refused.status).toBe(403)
    expect((await refused.json()).error.details[0]).toEqual({
      field: 'account',
      message: 'inactive'
    })

    const invited = await makeUser('mentor')
    await db.users.update({ where: { id: invited.id }, data: { status: 'invited' } })
    expect((await me(invited.token)).status).toBe(200)
    expect((await me(invited.token)).status).toBe(200)
    const row = await db.users.findUnique({ where: { id: invited.id }, select: { status: true } })
    expect(row.status).toBe('active')
    expect(
      await db.audit_logs.count({ where: { action: 'user.activated', entity_id: invited.id } })
    ).toBe(1)
  })
})

describe('security headers', () => {
  test('the API sends one strict set, and nginx adds HSTS', async () => {
    const response = await app.request('/health')
    expect(response.headers.get('x-frame-options')).toBe('DENY')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('referrer-policy')).toBe('no-referrer')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('strict-transport-security')).toBeNull()
  })
})
