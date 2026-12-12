import { describe, expect, test } from 'bun:test'
import { inSets, upcoming } from './sets.js'

const pages = (count) => Array.from({ length: count }, (_, index) => ({ step: 'play', index }))
const shape = (list) => list.map((page) => (page.step === 'break' ? '|' : page.set)).join('')

test('a game plays in sets of five with a break between sets', () => {
  expect(shape(inSets(pages(15)))).toBe('11111|22222|33333')
  expect(shape(inSets(pages(5)))).toBe('11111')
})

test('a short last set joins the one before it', () => {
  expect(shape(inSets(pages(12)))).toBe('11111|2222222')
  expect(shape(inSets(pages(4)))).toBe('1111')
})

describe('upcoming', () => {
  const played = inSets(pages(15))
  const indexes = (at) => upcoming(played, at).map((page) => page.index)

  test('from the start of a set it covers that set and the next one', () => {
    expect(indexes(0)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  test('inside a set it runs to the end of the next set', () => {
    expect(indexes(3)).toEqual([3, 4, 5, 6, 7, 8, 9])
  })

  test('in the last set it runs to the end', () => {
    expect(indexes(12)).toEqual([10, 11, 12, 13, 14])
  })
})
