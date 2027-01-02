import { COMPLETION_SLOTS, COMPLETION_WAITERS } from '../constants/index.js'
import { completionBusy } from '../exception/index.js'

export function completionQueue(slots, capacity) {
  const waiting = []
  let active = 0
  let limit = slots
  let steady = 0

  function drain() {
    while (active < limit && waiting.length) {
      active += 1
      waiting.shift()()
    }
  }

  return async (run) => {
    if (active < limit) active += 1
    else {
      if (waiting.length >= capacity) throw completionBusy()
      await new Promise((resolve) => waiting.push(resolve))
    }
    let contended = false
    const onContention = () => {
      contended = true
      limit = Math.min(2, slots)
      steady = 0
    }
    try {
      const result = await run(onContention)
      if (!contended && limit < slots && ++steady >= 64) {
        limit += 1
        steady = 0
      }
      return result
    } finally {
      active -= 1
      drain()
    }
  }
}

export const withCompletionSlot = completionQueue(COMPLETION_SLOTS, COMPLETION_WAITERS)
