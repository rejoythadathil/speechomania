import { expect, test } from 'bun:test'
import { countThisMinute, valkey } from '../service/index.js'

test('valkey stores, reads and expires a key', async () => {
  const key = `test:${crypto.randomUUID()}`
  await valkey.set(key, 'ok')
  await valkey.expire(key, 5)
  expect(await valkey.get(key)).toBe('ok')
  await valkey.del(key)
  expect(await valkey.get(key)).toBeNull()
})

test('the per-minute counter counts within a minute and always expires', async () => {
  const name = `test:count:${crypto.randomUUID()}`
  const now = Date.now()
  expect(await countThisMinute(name, now)).toBe(1)
  expect(await countThisMinute(name, now)).toBe(2)
  const key = `${name}:${Math.floor(now / 60000)}`
  expect(await valkey.ttl(key)).toBeGreaterThan(0)
  expect(await countThisMinute(name, now + 60000)).toBe(1)
})
