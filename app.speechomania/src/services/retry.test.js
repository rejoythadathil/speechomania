import { expect, test } from 'bun:test'
import { withRetry } from './retry.js'

const failing = (errors, value) => {
  let calls = 0
  const run = async () => {
    calls += 1
    if (errors.length) throw errors.shift()
    return value
  }
  return { run, calls: () => calls }
}

test('a save that fails on the network or a clash is tried again', async () => {
  const save = failing([{ status: 0 }, { status: 409 }, { status: 503 }], 'saved')
  expect(await withRetry(save.run, [0, 0, 0])).toBe('saved')
  expect(save.calls()).toBe(4)
})

test('a refused save is not tried again, and retries stop at the limit', async () => {
  const refused = failing([{ status: 400 }], 'saved')
  await expect(withRetry(refused.run, [0, 0])).rejects.toEqual({ status: 400 })
  expect(refused.calls()).toBe(1)
  const down = failing([{ status: 0 }, { status: 0 }, { status: 0 }], 'saved')
  await expect(withRetry(down.run, [0, 0])).rejects.toEqual({ status: 0 })
  expect(down.calls()).toBe(3)
})
