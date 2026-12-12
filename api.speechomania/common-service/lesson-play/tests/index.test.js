import { describe, expect, test } from 'bun:test'
import { perPlay, playerOf, stepCount, stepsTotal } from '../utils/index.js'

const steps = (count) => Array.from({ length: count }, () => ({}))

describe('rounds per play', () => {
  test('a lesson without a player is a story', () => {
    expect(playerOf({})).toBe('story')
    expect(playerOf(null)).toBe('story')
    expect(stepCount(null)).toBe(0)
  })

  test('a story plays every step', () => {
    expect(perPlay({ steps: steps(7), rounds: 3 })).toBe(7)
  })

  test('other games play their rounds, capped by the pool', () => {
    expect(perPlay({ player: 'pick', steps: steps(12), rounds: 5 })).toBe(5)
    expect(perPlay({ player: 'pick', steps: steps(4), rounds: 5 })).toBe(4)
    expect(perPlay({ player: 'pick', steps: steps(6) })).toBe(6)
  })

  test('match counts whole boards of pairs, and each board is one step', () => {
    const content = { player: 'match', steps: steps(10), rounds: 2 }
    expect(perPlay(content)).toBe(6)
    expect(stepsTotal(content)).toBe(2)
    expect(stepsTotal({ player: 'pick', steps: steps(8), rounds: 5 })).toBe(5)
  })
})
