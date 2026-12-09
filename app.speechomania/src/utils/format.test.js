import { expect, test } from 'bun:test'
import { age, toDate } from './format.js'

test('a date-only value is that calendar day wherever the browser is', () => {
  const day = toDate('2020-03-01')
  expect([day.getFullYear(), day.getMonth(), day.getDate()]).toEqual([2020, 2, 1])
  expect(toDate('2026-12-09T10:00:00Z').toISOString()).toBe('2026-12-09T10:00:00.000Z')
})

test('age turns over on the birthday itself', () => {
  const today = new Date()
  const born = `${today.getFullYear() - 5}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  expect(age(born)).toBe(5)
})
