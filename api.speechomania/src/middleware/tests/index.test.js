import { describe, expect, test } from 'bun:test'
import { Hono } from 'hono'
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
