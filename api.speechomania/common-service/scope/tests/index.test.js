import { describe, expect, test } from 'bun:test'
import { childScope, requestScope } from '../utils/index.js'

describe('scope rules', () => {
  test('admins see every child, mentors their own, parents their own', () => {
    expect(childScope({ id: 'a', role: 'admin' })).toEqual({})
    expect(childScope({ id: 'm', role: 'mentor' })).toEqual({ mentor_id: 'm' })
    expect(childScope({ id: 'p', role: 'parent' })).toEqual({ parent_id: 'p' })
  })

  test('admins see every suggestion, others only their own', () => {
    expect(requestScope({ id: 'a', role: 'admin' })).toEqual({})
    expect(requestScope({ id: 'm', role: 'mentor' })).toEqual({ requested_by: 'm' })
  })
})
