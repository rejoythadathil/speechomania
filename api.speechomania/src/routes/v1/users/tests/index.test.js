import { beforeAll, describe, expect, test } from 'bun:test'
import { getAuth } from 'firebase-admin/auth'
import { db } from '../../../../../common-service/db/service/index.js'
import { call, makeChild, makeUser } from '../../../../../test/helpers.js'

let admin, mentor, parent

beforeAll(async () => {
  admin = await makeUser('admin')
  mentor = await makeUser('mentor')
  parent = await makeUser('parent')
})

describe('users', () => {
  test('requests without a token are rejected', async () => {
    expect((await call(null, 'GET', '/auth/me')).status).toBe(401)
  })

  test('only admins can list or create users', async () => {
    expect((await call(mentor, 'GET', '/users')).status).toBe(403)
    expect(
      (
        await call(parent, 'POST', '/users', {
          email: 'x@test.speechomania.local',
          full_name: 'X',
          role: 'admin'
        })
      ).status
    ).toBe(403)
    expect((await call(admin, 'GET', '/users?role=mentor')).status).toBe(200)
  })

  test('the people list filters by one status or several', async () => {
    const invited = await makeUser('mentor')
    const blocked = await makeUser('mentor')
    await db.users.update({ where: { id: invited.id }, data: { status: 'invited' } })
    await db.users.update({ where: { id: blocked.id }, data: { status: 'disabled' } })
    const ids = async (status) =>
      (
        await call(admin, 'GET', '/users', undefined, { role: 'mentor', status, page_size: 100 })
      ).body.items.map((person) => person.id)
    const pickable = await ids('active,invited')
    expect(pickable).toContain(invited.id)
    expect(pickable).toContain(mentor.id)
    expect(pickable).not.toContain(blocked.id)
    const disabled = await ids('disabled')
    expect(disabled).toContain(blocked.id)
    expect(disabled).not.toContain(invited.id)
    expect(disabled).not.toContain(mentor.id)
    expect((await call(admin, 'GET', '/users', undefined, { status: 'active,gone' })).status).toBe(
      400
    )
  })

  test('admin invites a mentor and gets an invite link', async () => {
    const email = `invite.${crypto.randomUUID().slice(0, 8)}@test.speechomania.local`
    const created = await call(admin, 'POST', '/users', {
      email,
      full_name: 'New Mentor',
      role: 'mentor'
    })
    expect(created.status).toBe(201)
    expect(created.body.user.status).toBe('invited')
    expect(created.body.invite_link).toContain('oobCode')
    expect(
      (await call(admin, 'POST', '/users', { email, full_name: 'Again', role: 'mentor' })).status
    ).toBe(409)
  })

  test('invalid input lists the fields', async () => {
    const response = await call(admin, 'POST', '/users', { email: 'not-an-email', role: 'owner' })
    expect(response.status).toBe(400)
    expect(response.body.error.details.map((d) => d.field).sort()).toEqual([
      'email',
      'full_name',
      'role'
    ])
  })

  test('admin cannot disable or delete their own account', async () => {
    expect((await call(admin, 'PATCH', `/users/${admin.id}`, { status: 'disabled' })).status).toBe(
      400
    )
    expect((await call(admin, 'DELETE', `/users/${admin.id}`)).status).toBe(400)
  })

  test('deleting a mentor unassigns their children and blocks their sign-in', async () => {
    const leaving = await makeUser('mentor')
    const child = await makeChild(parent, admin, leaving)
    expect((await call(admin, 'DELETE', `/users/${leaving.id}`)).status).toBe(204)
    expect((await call(admin, 'GET', `/children/${child.id}`)).body.mentor_id).toBeNull()
    expect([401, 403]).toContain((await call(leaving, 'GET', '/auth/me')).status)
  })

  test('setting a status always brings the Firebase account in line', async () => {
    const person = await makeUser('mentor')
    const { firebase_uid: uid } = await db.users.findUnique({ where: { id: person.id } })
    await getAuth().updateUser(uid, { disabled: true })
    expect((await call(admin, 'PATCH', `/users/${person.id}`, { status: 'active' })).status).toBe(
      200
    )
    expect((await getAuth().getUser(uid)).disabled).toBe(false)
  })

  test('user metadata is never taken from the client', async () => {
    const person = await makeUser('parent')
    const response = await call(admin, 'PATCH', `/users/${person.id}`, {
      metadata: { demo: true, deletion_request: { status: 'pending' } }
    })
    expect(response.status).toBe(400)
    const row = await db.users.findUnique({ where: { id: person.id } })
    expect(row.metadata).toEqual({})
    const email = `meta.${crypto.randomUUID().slice(0, 8)}@test.speechomania.local`
    expect(
      (
        await call(admin, 'POST', '/users', {
          email,
          full_name: 'Meta',
          role: 'mentor',
          metadata: { demo: true }
        })
      ).status
    ).toBe(400)
  })

  test('inviting a removed person points to Backup', async () => {
    const gone = await makeUser('mentor')
    await call(admin, 'DELETE', `/users/${gone.id}`)
    const again = await call(admin, 'POST', '/users', {
      email: gone.email,
      full_name: 'Again',
      role: 'mentor'
    })
    expect(again.status).toBe(409)
    expect(again.body.error.message).toContain('Backup')
  })

  test('a parent with children cannot be deleted', async () => {
    const busy = await makeUser('parent')
    await makeChild(busy, admin)
    expect((await call(admin, 'DELETE', `/users/${busy.id}`)).status).toBe(409)
  })
})
