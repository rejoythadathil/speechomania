import { expect, test } from 'bun:test'
import { niceMax } from './scale.js'

test('the axis top and its half are whole numbers', () => {
  for (const value of [0, 3, 5, 7, 10, 25, 50, 99, 120, 2500]) {
    const max = niceMax(value)
    expect(max).toBeGreaterThanOrEqual(value)
    expect(Number.isInteger(max / 2)).toBe(true)
  }
})
