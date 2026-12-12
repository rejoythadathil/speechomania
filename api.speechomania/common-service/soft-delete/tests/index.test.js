import { describe, expect, test } from 'bun:test'
import { deletedMark, withoutMark } from '../utils/index.js'

describe('soft delete marks', () => {
  test('a mark records who and when, plus anything needed to restore', () => {
    const now = new Date('2026-12-01T00:00:00Z')
    expect(deletedMark({ id: 'u' }, { status: 'active' }, now)).toEqual({
      at: '2026-12-01T00:00:00.000Z',
      by: 'u',
      status: 'active'
    })
  })

  test('restoring drops only the mark', () => {
    expect(withoutMark({ deleted: {}, demo: true })).toEqual({ demo: true })
    expect(withoutMark(null)).toEqual({})
  })
})
