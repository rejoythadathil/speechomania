import { expect, test } from 'bun:test'
import { avatarOf } from '../utils/index.js'

test('a person shows their chosen avatar, or one made from their id', () => {
  expect(avatarOf({ id: 'u1', metadata: { avatar: 'u1-3' } })).toBe('u1-3')
  expect(avatarOf({ id: 'u1', metadata: {} })).toBe('u1')
  expect(avatarOf({ id: 'u1' })).toBe('u1')
})
