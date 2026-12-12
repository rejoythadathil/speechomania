import { beforeAll, describe, expect, test } from 'bun:test'
import { call, makeChild, makePublishedLesson, makeUser } from './helpers.js'

let admin, mentor, otherMentor, parent, otherParent, child, assigned, unassigned

beforeAll(async () => {
  admin = await makeUser('admin')
  mentor = await makeUser('mentor')
  otherMentor = await makeUser('mentor')
  parent = await makeUser('parent')
  otherParent = await makeUser('parent')
  child = await makeChild(parent, admin, mentor)
  assigned = await makePublishedLesson(admin)
  unassigned = await makePublishedLesson(admin)
  await call(admin, 'PUT', `/children/${child.id}/lessons`, { slugs: [assigned.slug] })
})

describe('pagination contract', () => {
  test('every list returns the same page shape and honours page_size', async () => {
    for (const path of [
      '/users',
      '/children',
      '/lessons',
      '/change-requests',
      '/audit',
      `/children/${child.id}/remarks`,
      '/dashboard/follow-up'
    ]) {
      const { status, body } = await call(admin, 'GET', path, undefined, { page: 1, page_size: 2 })
      expect(status).toBe(200)
      expect(body).toMatchObject({ page: 1, page_size: 2 })
      expect(body.items.length).toBeLessThanOrEqual(2)
      expect(body.total_pages).toBe(Math.max(1, Math.ceil(body.total / 2)))
    }
  })

  test('a page past the end still reports the real total', async () => {
    const first = await call(admin, 'GET', '/users', undefined, { page_size: 1 })
    const far = await call(admin, 'GET', '/users', undefined, { page: 9999, page_size: 1 })
    expect(far.body.items).toEqual([])
    expect(far.body.total).toBe(first.body.total)
  })

  test('page_size above 100 is rejected', async () => {
    expect((await call(admin, 'GET', '/children', undefined, { page_size: 500 })).status).toBe(400)
  })
})

describe('domain scoping', () => {
  test('parents only see lessons assigned to their own children', async () => {
    const mine = await call(parent, 'GET', '/lessons', undefined, { page_size: 100 })
    expect(mine.body.items.map((lesson) => lesson.id)).toEqual([assigned.id])
    expect((await call(parent, 'GET', `/lessons/${unassigned.id}`)).status).toBe(404)
    expect((await call(otherParent, 'GET', `/lessons/${assigned.id}`)).status).toBe(404)
  })

  test('mentors do not receive parent emails or consent records, admins and the parent do', async () => {
    const seen = (await call(mentor, 'GET', `/children/${child.id}`)).body
    expect(seen.parent_email).toBeNull()
    expect(seen).not.toHaveProperty('consent_at')
    expect(seen).not.toHaveProperty('consent_version')
    expect((await call(mentor, 'GET', '/children')).body.items[0]).not.toHaveProperty('consent_at')
    expect((await call(parent, 'GET', `/children/${child.id}`)).body.consent_at).toBeTruthy()
    expect((await call(admin, 'GET', `/children/${child.id}`)).body.parent_email).toBe(parent.email)
    expect((await call(parent, 'GET', `/children/${child.id}`)).body.parent_email).toBe(
      parent.email
    )
  })

  test('no API answer may be cached, including errors', async () => {
    for (const [user, path] of [
      [parent, `/children/${child.id}`],
      [otherParent, `/children/${child.id}`],
      [null, '/children']
    ]) {
      expect((await call(user, 'GET', path)).headers.get('cache-control')).toBe('no-store')
    }
  })

  test('a mentor moved off a child can no longer edit or delete their remarks there', async () => {
    const { body: remark } = await call(mentor, 'POST', `/children/${child.id}/remarks`, {
      body: 'Before the move',
      visibility: 'internal'
    })
    await call(admin, 'PUT', `/children/${child.id}/mentor`, { mentor_id: otherMentor.id })
    expect(
      (await call(mentor, 'PATCH', `/remarks/${remark.id}`, { body: 'Edited later' })).status
    ).toBe(404)
    expect((await call(mentor, 'DELETE', `/remarks/${remark.id}`)).status).toBe(404)
    expect((await call(admin, 'DELETE', `/remarks/${remark.id}`)).status).toBe(204)
  })

  test("a mentor cannot page through another mentor's remarks or follow-up list", async () => {
    expect((await call(mentor, 'GET', `/children/${child.id}/remarks`)).status).toBe(404)
    const followUp = await call(mentor, 'GET', '/dashboard/follow-up', undefined, {
      page_size: 100
    })
    expect(followUp.body.items.some((item) => item.id === child.id)).toBe(false)
  })
})

describe('role matrix', () => {
  const id = '01900000-0000-7000-8000-000000000000'

  test('admin-only routes refuse mentors and parents', async () => {
    const routes = [
      ['POST', '/assessments', { title: 'X' }],
      ['PATCH', `/assessments/${id}`, { title: 'X' }],
      ['POST', `/assessments/${id}/publish`],
      ['DELETE', `/assessments/${id}`],
      ['POST', '/lessons', { slug: 'x', title: 'X', content: { steps: [] } }],
      ['GET', `/lessons/${id}/versions`],
      ['PATCH', `/lessons/${id}`, { title: 'X' }],
      ['PATCH', `/lessons/${id}/check`, { enabled: true }],
      ['POST', `/lessons/${id}/publish`],
      ['POST', `/lessons/${id}/voice`],
      ['POST', `/lessons/${id}/draft`],
      ['DELETE', `/lessons/${id}`],
      ['PUT', `/children/${child.id}/mentor`, { mentor_id: null }],
      ['DELETE', `/children/${child.id}`],
      ['GET', '/users'],
      ['POST', '/users', { email: 'x@example.com', full_name: 'X', role: 'mentor' }],
      ['PATCH', `/users/${id}`, { full_name: 'X' }],
      ['DELETE', `/users/${id}`],
      ['POST', `/users/${id}/erase`],
      ['GET', '/audit'],
      ['GET', '/backup'],
      ['PUT', '/backup/settings', { retention_days: 60 }]
    ]
    for (const [method, path, body] of routes) {
      for (const user of [mentor, parent]) {
        const { status } = await call(user, method, path, body)
        if (status !== 403) throw new Error(`${user.role} ${method} ${path} -> ${status}`)
      }
    }
  })

  test('staff-only routes refuse parents, and parent-only routes refuse staff', async () => {
    const staffOnly = [
      ['GET', '/assessments'],
      ['GET', `/assessments/${id}/summary`],
      ['GET', `/assessments/${id}/results`],
      ['DELETE', `/assessments/${id}/assignments/${child.id}`],
      ['GET', '/exports/children'],
      ['GET', '/change-requests']
    ]
    for (const [method, path] of staffOnly) {
      const { status } = await call(parent, method, path)
      if (status !== 403) throw new Error(`parent ${method} ${path} -> ${status}`)
    }
    const parentOnly = [
      ['GET', `/learning/children/${child.id}/assessments`],
      ['GET', `/reports/children/${child.id}/progress`],
      ['GET', '/account/deletion']
    ]
    for (const [method, path] of parentOnly) {
      for (const user of [admin, mentor]) {
        const { status } = await call(user, method, path)
        if (status !== 403) throw new Error(`${user.role} ${method} ${path} -> ${status}`)
      }
    }
  })

  test("another parent cannot reach a child's assessments, exit or report", async () => {
    const routes = [
      ['GET', `/learning/children/${child.id}/assessments`],
      ['GET', `/learning/children/${child.id}/assessments/${id}`],
      ['POST', `/learning/children/${child.id}/exit`, { pin: '1234' }],
      ['GET', `/reports/children/${child.id}/progress`]
    ]
    for (const [method, path, body] of routes) {
      const { status } = await call(otherParent, method, path, body)
      if (status !== 404) throw new Error(`other parent ${method} ${path} -> ${status}`)
    }
  })

  test('a mentor cannot delete a child or reach one that is not theirs', async () => {
    const theirs = await makeChild(parent, admin, mentor)
    const path = `/children/${theirs.id}`
    expect((await call(mentor, 'GET', path)).status).toBe(200)
    expect((await call(otherMentor, 'GET', path)).status).toBe(404)
    expect((await call(otherMentor, 'PUT', `${path}/lessons`, { slugs: [] })).status).toBe(404)
    expect((await call(mentor, 'DELETE', path)).status).toBe(403)
  })
})
