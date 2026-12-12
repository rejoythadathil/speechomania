import { beforeAll, describe, expect, test } from 'bun:test'
import { db } from '../../../../../common-service/db/service/index.js'
import { call, makeChild, makeUser } from '../../../../../test/helpers.js'

let admin, mentor, otherMentor, parent, child

beforeAll(async () => {
  admin = await makeUser('admin')
  mentor = await makeUser('mentor')
  otherMentor = await makeUser('mentor')
  parent = await makeUser('parent')
  child = await makeChild(parent, admin, mentor)
})

describe('remarks', () => {
  test('assigned mentors and admins can write remarks; others cannot', async () => {
    expect(
      (
        await call(mentor, 'POST', `/children/${child.id}/remarks`, {
          body: 'Good focus today',
          visibility: 'shared'
        })
      ).status
    ).toBe(201)
    expect(
      (await call(admin, 'POST', `/children/${child.id}/remarks`, { body: 'Internal admin note' }))
        .status
    ).toBe(201)
    expect(
      (await call(otherMentor, 'POST', `/children/${child.id}/remarks`, { body: 'Not mine' }))
        .status
    ).toBe(404)
    expect(
      (await call(parent, 'POST', `/children/${child.id}/remarks`, { body: 'Parent note' })).status
    ).toBe(403)
  })

  test('a remark cannot carry client metadata', async () => {
    const response = await call(mentor, 'POST', `/children/${child.id}/remarks`, {
      body: 'Tagged',
      metadata: { demo: true }
    })
    expect(response.status).toBe(400)
  })

  test('parents only see shared remarks', async () => {
    const forParent = await call(parent, 'GET', `/children/${child.id}/remarks`)
    expect(forParent.body.items.length).toBe(1)
    expect(forParent.body.items[0].visibility).toBe('shared')
    const forMentor = await call(mentor, 'GET', `/children/${child.id}/remarks`)
    expect(forMentor.body.items.length).toBe(2)
  })

  test('only the author edits; author or admin deletes', async () => {
    const { body: remark } = await call(mentor, 'POST', `/children/${child.id}/remarks`, {
      body: 'Draft note'
    })
    expect(
      (await call(otherMentor, 'PATCH', `/remarks/${remark.id}`, { body: 'Hijack' })).status
    ).toBe(404)
    expect(
      (await call(admin, 'PATCH', `/remarks/${remark.id}`, { body: 'Admin edit' })).status
    ).toBe(403)
    expect(
      (await call(mentor, 'PATCH', `/remarks/${remark.id}`, { body: 'Edited note' })).body.body
    ).toBe('Edited note')
    expect((await call(admin, 'DELETE', `/remarks/${remark.id}`)).status).toBe(204)
  })

  test('the child keeps the time of its latest remark through delete and restore', async () => {
    const own = await makeChild(parent, admin, mentor)
    const lastAt = async () =>
      (await db.children.findUnique({ where: { id: own.id }, select: { last_remark_at: true } }))
        .last_remark_at
    expect(await lastAt()).toBeNull()
    const write = async (text) =>
      (
        await call(mentor, 'POST', `/children/${own.id}/remarks`, {
          body: text,
          visibility: 'internal'
        })
      ).body
    const first = await write('First note')
    const second = await write('Second note')
    expect((await lastAt()).toISOString()).toBe(new Date(second.created_at).toISOString())
    await call(mentor, 'DELETE', `/remarks/${second.id}`)
    expect((await lastAt()).toISOString()).toBe(new Date(first.created_at).toISOString())
    await call(admin, 'POST', `/backup/notes/${second.id}/restore`)
    expect((await lastAt()).toISOString()).toBe(new Date(second.created_at).toISOString())
    await call(mentor, 'DELETE', `/remarks/${second.id}`)
    await call(mentor, 'DELETE', `/remarks/${first.id}`)
    expect(await lastAt()).toBeNull()
  })
})
