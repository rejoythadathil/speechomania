import { expect, test } from 'bun:test'
import { checkpointOf, restoreLesson } from './checkpoint.js'

test('resume restores board order, sides and breaks with fresh content only', () => {
  const pages = [
    { step: 'card', index: 0 },
    { step: 'play', index: 3, side: 'left', group: [3, 1, 0] },
    { step: 'break', set: 1, sets: 2 },
    { step: 'quiz', index: 2, side: 'right' }
  ]
  const snapshot = checkpointOf(
    pages.map((page) => ({ ...page, steps: ['private'], lines: { audio: 'expired' } })),
    1,
    [{ correct: true }],
    new Set([1])
  )
  expect(JSON.stringify(snapshot)).not.toContain('expired')
  expect(JSON.stringify(snapshot)).not.toContain('private')
  expect(snapshot.at).toBe(2)
  expect(snapshot.scored).toEqual([1])
  const restored = restoreLesson(
    snapshot.order,
    [{ step: 'card', step_data: 'fresh-card' }],
    'match',
    (index) => ({ step_data: 'fresh-' + index }),
    'intro'
  )
  expect(restored[0].step_data).toBe('fresh-card')
  expect(restored[1]).toMatchObject({ step_data: 'fresh-3', group: [3, 1, 0], intro: 'intro' })
  expect(restored[2].step).toBe('break')
  expect(restored[3]).toMatchObject({ side: 'right', step_data: 'fresh-2' })
})
