import { beforeAll, describe, expect, test } from 'bun:test'
import { call, makeUser } from '../../../../../test/helpers.js'

let admin, mentor, parent

beforeAll(async () => {
  admin = await makeUser('admin')
  mentor = await makeUser('mentor')
  parent = await makeUser('parent')
})

describe('audit', () => {
  test('only admins read the audit log', async () => {
    expect((await call(mentor, 'GET', '/audit')).status).toBe(403)
    expect((await call(parent, 'GET', '/audit')).status).toBe(403)
    expect((await call(null, 'GET', '/audit')).status).toBe(401)
    expect((await call(admin, 'GET', '/audit')).status).toBe(200)
  })

  test('settings, assessment and play rows can be filtered, newest first', async () => {
    await call(admin, 'PUT', '/backup/settings', { retention_days: 60 })
    await call(admin, 'PUT', '/backup/settings', { retention_days: 90 })
    for (const type of ['assessment', 'attempt'])
      expect((await call(admin, 'GET', '/audit', undefined, { entity_type: type })).status).toBe(
        200
      )
    const rows = (await call(admin, 'GET', '/audit', undefined, { entity_type: 'settings' })).body
      .items
    expect(rows[0].diff.retention_days).toBe(90)
    const times = rows.map((row) => Date.parse(row.created_at))
    expect(times).toEqual([...times].sort((a, b) => b - a))
  })
})
