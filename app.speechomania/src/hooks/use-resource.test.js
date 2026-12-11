import { expect, mock, test } from 'bun:test'

mock.module('@/services/api.js', () => ({ api: () => Promise.resolve(null) }))
const { visibleState } = await import('./use-resource.js')

test('visibleState hides the previous record while another path loads', () => {
  const loaded = { path: '/children/a', data: { id: 'a' }, error: null, loading: false }
  expect(visibleState(loaded, '/children/a')).toBe(loaded)
  expect(visibleState(loaded, '/children/b')).toEqual({
    path: '/children/b',
    data: null,
    error: null,
    loading: true
  })
  expect(visibleState(loaded, null).loading).toBe(false)
})
