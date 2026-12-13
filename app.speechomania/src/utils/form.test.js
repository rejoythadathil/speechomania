import { expect, test } from 'bun:test'
import { alertError, listFilters } from './form.js'

test('an error with field messages stays by its fields, any other shows as an alert', () => {
  const other = { message: 'Network down' }
  expect(alertError(null, {})).toBeNull()
  expect(
    alertError({ message: 'Some fields need attention' }, { title: 'Title is required' })
  ).toBe(null)
  expect(alertError(other, {})).toBe(other)
})

test('list filters drop "all" and empty values', () => {
  expect(listFilters({ q: '', status: 'all', level: 'green', unassigned: undefined })).toEqual({
    level: 'green'
  })
})
