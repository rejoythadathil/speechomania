import 'fake-indexeddb/auto'
import { expect, test } from 'bun:test'
import { progressQueue } from './progress.js'

const scope = { owner: 'family', child: 'child', id: 'attempt' }
const answer = (index) => ({
  steps_completed: index + 1,
  events: [{ step: 'play', index, correct: true, latency_ms: 400 }]
})
const finish = { completed: true, steps_completed: 1, events: [] }
function fixture() {
  const calls = []
  const config = {
    name: crypto.randomUUID(),
    owner: () => scope.owner,
    online: () => false,
    retry: (run) => run(),
    patch: async (id, body) => {
      calls.push({ id, ...body })
      return { id, status: body.completed ? 'completed' : 'in_progress' }
    }
  }
  return { calls, config, open: () => progressQueue(config) }
}

test('pending answers and completion survive reload and only clear on acknowledgement', async () => {
  const { open, config, calls } = fixture()
  await open().save(scope, answer(0), { at: 1 })
  expect((await open().read(scope)).checkpoint).toEqual({ at: 1 })
  expect(await open().save(scope, finish)).toEqual({ pending: true })
  expect(calls).toHaveLength(0)
  config.online = () => true
  await open().recover()
  expect(calls).toEqual([{ id: scope.id, ...finish, events: answer(0).events }])
  expect(await open().read(scope)).toBeNull()
})

test('account and child boundaries survive changing sessions', async () => {
  const { open, config, calls } = fixture()
  await open().save(scope, finish)
  config.owner = () => 'another'
  config.online = () => true
  await open().recover()
  expect(await open().read(scope)).toBeNull()
  expect(await open().save(scope, finish)).toBe(false)
  expect(calls).toHaveLength(0)
  config.owner = () => scope.owner
  expect(await open().read({ ...scope, child: 'other' })).toBeNull()
  await open().recover()
  expect(calls).toHaveLength(1)
})

test('offline backlog uses ordered batches with completion only on the last patch', async () => {
  const { open, config, calls } = fixture()
  const queue = open()
  await Promise.all(Array.from({ length: 121 }, (_, i) => queue.save(scope, answer(i))))
  await queue.save(scope, { ...finish, steps_completed: 121 })
  config.online = () => true
  await open().recover()
  expect(calls.map((c) => [c.events.length, c.completed])).toEqual([
    [50, false],
    [50, false],
    [21, true]
  ])
  expect(calls.flatMap((c) => c.events.map((e) => e.index))).toEqual(
    Array.from({ length: 121 }, (_, i) => i)
  )
})

test('lost or malformed acknowledgement replays the same attempt and payload', async () => {
  const { open, config, calls } = fixture()
  config.online = () => true
  const patch = config.patch
  config.patch = async (...args) => {
    await patch(...args)
    return null
  }
  expect(await open().save(scope, { ...answer(0), completed: true })).toEqual({ pending: true })
  config.patch = patch
  await open().recover()
  expect(calls[0]).toEqual(calls[1])
  expect(await open().read(scope)).toBeNull()
})

test('a late patch cannot remove newer answers or a queued finish', async () => {
  const { open, config, calls } = fixture()
  const patch = config.patch
  const entered = Promise.withResolvers()
  const release = Promise.withResolvers()
  config.online = () => true
  config.patch = async (...args) => {
    entered.resolve()
    await release.promise
    return patch(...args)
  }
  const queue = open()
  const old = queue.save(scope, answer(0))
  await entered.promise
  const next = queue.save(scope, answer(1))
  const done = queue.save(scope, { ...finish, steps_completed: 2 })
  await queue.read(scope)
  release.resolve()
  await Promise.all([old, next])
  expect((await done).status).toBe('completed')
  expect(calls.flatMap((c) => c.events.map((e) => e.index))).toEqual([0, 1])
  expect(calls.filter((c) => c.completed)).toHaveLength(1)
})

for (const status of [401, 409, 429, 503, 403, 422]) {
  test('recovery handles ' + status, async () => {
    const { config, open } = fixture()
    config.online = () => true
    config.patch = async () => {
      throw Object.assign(new Error('response'), { status })
    }
    await open().save(scope, finish)
    expect(Boolean(await open().read(scope))).toBe(![403, 422].includes(status))
  })
}

test('an attempt the server already closed is dropped, not resent', async () => {
  const { config, open } = fixture()
  config.online = () => true
  config.patch = async () => {
    throw Object.assign(new Error('response'), {
      status: 409,
      details: [{ field: 'attempt', message: 'finished' }]
    })
  }
  expect(await open().save(scope, finish)).toBe(false)
  expect(await open().read(scope)).toBeNull()
})

test('expired data is never replayed', async () => {
  const { open, config, calls } = fixture()
  await open().save(scope, finish)
  const now = Date.now
  try {
    Date.now = () => now() + 7 * 86400000 + 1
    config.online = () => true
    await open().recover()
  } finally {
    Date.now = now
  }
  expect(calls).toHaveLength(0)
  expect(await open().read(scope)).toBeNull()
})

test('an acknowledged answer stays in the checkpoint but is not sent again', async () => {
  const { open, config, calls } = fixture()
  config.online = () => true
  const answers = answer(0).events
  await open().save(scope, answer(0), { answers, at: 1 }, answers)
  expect((await open().read(scope)).checkpoint.answers).toEqual(answers)
  await open().save(scope, finish, null, answers)
  expect(calls[1].events).toEqual([])
})

test('a lost completion response keeps the original payload through backoff', async () => {
  const { config, open, calls } = fixture()
  config.online = () => true
  const patch = config.patch
  config.patch = async (...args) => {
    const response = await patch(...args)
    if (calls.length === 1) throw new Error('offline')
    return response
  }
  config.retry = async (run) => run().catch(run)
  expect((await open().save(scope, { ...answer(0), completed: true })).status).toBe('completed')
  expect(calls[1]).toEqual(calls[0])
})

test('private browsing storage failure falls back to bounded online patches', async () => {
  const { open, config, calls } = fixture()
  const original = indexedDB.open
  indexedDB.open = () => {
    throw new Error('storage disabled')
  }
  try {
    expect(await open().save(scope, finish, null, [])).toBe(false)
    config.online = () => true
    const answers = Array.from({ length: 52 }, (_, i) => answer(i).events[0])
    expect((await open().save(scope, finish, null, answers)).status).toBe('completed')
    expect(calls.map((c) => [c.events.length, c.completed])).toEqual([
      [50, false],
      [2, true]
    ])
  } finally {
    indexedDB.open = original
  }
})

test('a second tab acknowledging the same batch does not discard a later event', async () => {
  const { config, open, calls } = fixture()
  await open().save(scope, answer(0))
  config.online = () => true
  const held = Promise.withResolvers()
  const sent = Promise.withResolvers()
  const first = progressQueue({
    ...config,
    online: () => config.online(),
    patch: async (id, body) => {
      sent.resolve()
      await held.promise
      return config.patch(id, body)
    }
  })
  const slow = first.recover()
  await sent.promise
  await open().recover()
  config.online = () => false
  await open().save(scope, answer(1))
  held.resolve()
  await slow
  expect((await open().read(scope)).pending).toEqual(answer(1).events)
  expect(calls).toHaveLength(2)
})

test('changing account during retry never sends the previous family’s events under a new login', async () => {
  const { config, open, calls } = fixture()
  let current = scope.owner
  config.owner = () => current
  config.online = () => true
  config.retry = async (run) => {
    current = 'someone-else'
    return run()
  }
  await open().save(scope, finish)
  expect(calls).toHaveLength(0)
  current = scope.owner
  expect((await open().read(scope)).completed).toBe(true)
})
