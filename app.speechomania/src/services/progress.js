import { openDB } from 'idb'
import { withRetry } from './retry.js'

const STORE = 'attempts'
const KEEP_MS = 7 * 86400000
const keyOf = ({ owner, child, id }) => [owner, child, id]
const resend = ({ status, details }) =>
  details?.[0]?.field !== 'attempt' &&
  (!status || [401, 408, 409, 429].includes(status) || status >= 500)

export function progressQueue({
  owner,
  patch,
  online,
  name = 'speechomania-progress-v1',
  retry = withRetry
}) {
  let connection
  const active = new Map()
  const database = () => {
    connection ??= openDB(name, 1, {
      upgrade(db) {
        db.createObjectStore(STORE)
      }
    }).catch((error) => {
      connection = null
      throw error
    })
    return connection
  }

  async function change(scope, update) {
    const db = await database()
    const tx = db.transaction(STORE, 'readwrite')
    tx.done.catch(() => null)
    const key = keyOf(scope)
    const current = await tx.store.get(key)
    const row = update(current?.expires > Date.now() ? current : null)
    if (row) await tx.store.put(row, key)
    else await tx.store.delete(key)
    await tx.done
    return row
  }

  async function read(scope) {
    if (owner() !== scope.owner) return null
    const row = await (await database()).get(STORE, keyOf(scope))
    return owner() === scope.owner && row?.expires > Date.now() ? row : null
  }

  async function deliver(scope) {
    let saved
    for (;;) {
      const row = await read(scope)
      if (!row || (!row.pending.length && !row.completed)) return saved ?? false
      const events = row.pending.slice(0, 50)
      const completed = row.completed && events.length === row.pending.length
      const send = async () => {
        if (owner() !== scope.owner || !online()) return null
        const result = await patch(scope.id, { events, steps_completed: row.steps, completed })
        if (result?.id !== scope.id || (completed && result.status !== 'completed'))
          throw new Error('Missing acknowledgement')
        return result
      }
      try {
        saved = completed ? await retry(send) : await send()
        if (!saved) return { pending: true }
      } catch (error) {
        if (resend(error)) return { pending: true }
        await change(scope, () => null)
        return false
      }
      const offset = row.offset + events.length
      await change(scope, (current) => {
        if (!current || completed) return null
        const count = Math.max(0, offset - current.offset)
        return { ...current, offset: current.offset + count, pending: current.pending.slice(count) }
      })
      if (completed) return saved
    }
  }

  function flush(scope) {
    const key = JSON.stringify(keyOf(scope))
    const previous = active.get(key)
    const task = (previous ?? Promise.resolve())
      .then(async (last) => {
        if (last?.status === 'completed') return last
        return deliver(scope)
      })
      .catch(() => false)
    active.set(key, task)
    return task.finally(() => {
      if (active.get(key) === task) active.delete(key)
    })
  }

  async function save(scope, body, checkpoint, answers) {
    if (!scope.owner || owner() !== scope.owner) return false
    try {
      await change(scope, (current) => ({
        ...scope,
        expires: Date.now() + KEEP_MS,
        offset: current?.offset ?? 0,
        pending: answers
          ? answers.slice(current?.offset ?? 0)
          : [...(current?.pending ?? []), ...body.events],
        steps: body.steps_completed,
        completed: !!body.completed,
        checkpoint: body.completed ? null : checkpoint
      }))
    } catch {
      if (!online() || !body.completed || !answers) return false
      try {
        let result
        for (let i = 0; i < Math.max(1, answers.length); i += 50) {
          const completed = i + 50 >= answers.length
          result = await retry(() => {
            if (owner() !== scope.owner)
              throw Object.assign(new Error('Session changed'), { status: 401 })
            return patch(scope.id, { ...body, events: answers.slice(i, i + 50), completed })
          })
          if (result?.id !== scope.id) return false
        }
        return result?.status === 'completed' ? result : false
      } catch {
        return false
      }
    }
    if (!online()) return { pending: true }
    return flush(scope)
  }

  async function recover() {
    const uid = owner()
    if (!uid) return
    const db = await database()
    const tx = db.transaction(STORE, 'readwrite')
    tx.done.catch(() => null)
    let cursor = await tx.store.openCursor()
    const work = []
    while (cursor) {
      const row = cursor.value
      if (row.expires <= Date.now()) await cursor.delete()
      else if (row.owner === uid && (row.pending.length || row.completed))
        work.push({ owner: uid, child: row.child, id: row.id })
      cursor = await cursor.continue()
    }
    await tx.done
    for (const scope of work) {
      if (owner() !== uid || !online()) break
      await flush(scope)
    }
  }
  return { save, read, recover }
}
