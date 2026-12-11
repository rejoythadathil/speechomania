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
