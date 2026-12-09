import { expect, test } from 'bun:test'
import { draftChanged, playOptions, withKeys } from './lesson-draft.js'

const lesson = {
  title: 'Colours',
  content: { rounds: 5, steps: [{ text: 'Red', audio: { key: 'a', duration: 1 } }] }
}

test('a draft is unchanged until a field differs, whatever the key order', () => {
  const steps = withKeys([{ audio: { duration: 1, key: 'a' }, text: 'Red' }])
  expect(draftChanged(lesson, { title: 'Colours', rounds: 5, steps })).toBe(false)
  expect(draftChanged(lesson, { title: 'Colour', rounds: 5, steps })).toBe(true)
  expect(draftChanged(lesson, { title: 'Colours', rounds: null, steps })).toBe(true)
  const edited = [{ ...steps[0], text: 'Blue' }]
  expect(draftChanged(lesson, { title: 'Colours', rounds: 5, steps: edited })).toBe(true)
})

test('rebuilt steps keep their keys by position', () => {
  const [first] = withKeys([{ text: 'A' }])
  const [again, added] = withKeys([{ text: 'A2' }, { text: 'B' }], [first.key])
  expect(again.key).toBe(first.key)
  expect(added.key).toBeString()
})

test('a memory game offers whole boards, counted in pairs', () => {
  const { limit, options } = playOptions('match', 12, 3)
  expect(limit).toBe(4)
  expect(options.map((option) => option.id)).toEqual(['2', '3', 'all'])
  expect(options.at(-1).label).toBe('All 12 pairs each play')
  expect(playOptions('cards', 12, 3).options.map((option) => option.id)).toEqual(['5', '10', 'all'])
})
