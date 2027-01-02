import { beforeAll, describe, expect, test } from 'bun:test'
import { call, makeChild, makePublishedLesson, makeUser } from '../../../../../test/helpers.js'
import { db } from '../../../../../common-service/db/service/index.js'
import { media, mediaReady } from '../../../../../common-service/storage/service/index.js'
import { childView, isJpeg, photoKey } from '../utils/index.js'

let admin, mentor, otherMentor, parent, otherParent, child

beforeAll(async () => {
  admin = await makeUser('admin')
  mentor = await makeUser('mentor')
  otherMentor = await makeUser('mentor')
  parent = await makeUser('parent')
  otherParent = await makeUser('parent')
  child = await makeChild(parent, admin, mentor)
})

describe('children', () => {
  test('a child of an invited family waits for the mentor to choose lessons', () => {
    expect(child.assigned_lessons).toEqual([])
  })

  test('a parent removes only their own child, and a mentor removes none', async () => {
    const leaving = await makeChild(parent, admin, mentor)
    const path = `/children/${leaving.id}`
    expect((await call(otherParent, 'DELETE', path)).status).toBe(404)
    expect((await call(mentor, 'DELETE', path)).status).toBe(403)
    expect((await call(parent, 'DELETE', path)).status).toBe(204)
    expect((await call(parent, 'GET', path)).status).toBe(404)
    expect((await call(parent, 'GET', `/learning${path}`)).status).toBe(404)
    expect((await call(mentor, 'GET', path)).status).toBe(404)
    const kept = await db.children.findUnique({ where: { id: leaving.id } })
    expect(kept.deleted_at).not.toBeNull()
  })

  test('consent is required to add a child', async () => {
    const response = await call(parent, 'POST', '/children', { display_name: 'No consent' })
    expect(response.status).toBe(400)
    expect(response.body.error.details[0].field).toBe('consent_given')
  })

  test('a child lives in India by default and only real time zones are kept', async () => {
    expect((await call(parent, 'GET', `/children/${child.id}`)).body.timezone).toBe('Asia/Kolkata')
    const moved = await call(parent, 'PATCH', `/children/${child.id}`, {
      timezone: 'america/new_york'
    })
    expect(moved.status).toBe(200)
    expect(moved.body.timezone).toBe('America/New_York')
    expect(
      (await call(parent, 'PATCH', `/children/${child.id}`, { timezone: 'Mars/Base' })).status
    ).toBe(400)
    await call(parent, 'PATCH', `/children/${child.id}`, { timezone: 'Asia/Kolkata' })
  })

  test('server-owned fields cannot be written by the client', async () => {
    const created = await call(parent, 'POST', '/children', {
      display_name: 'Tagged',
      consent_given: true,
      metadata: { demo: true }
    })
    expect(created.status).toBe(400)
    expect(created.body.error.details[0].field).toBe('metadata')
    const updated = await call(parent, 'PATCH', `/children/${child.id}`, {
      metadata: { demo: true }
    })
    expect(updated.status).toBe(400)
    expect(
      (await call(parent, 'PATCH', `/children/${child.id}`, { avatar_key: 'pg-dump/x' })).status
    ).toBe(400)
  })

  test('a child born today can be added in any time zone, but not one born tomorrow', async () => {
    const day = (offset) => new Date(Date.now() + offset).toISOString().slice(0, 10)
    const born = (date_of_birth) =>
      call(parent, 'PATCH', `/children/${child.id}`, { date_of_birth })
    expect((await born(day(14 * 60 * 60 * 1000))).status).toBe(200)
    expect((await born(day(2 * 24 * 60 * 60 * 1000))).status).toBe(400)
    await born(null)
  })

  test('a parent cannot add a child for another parent', async () => {
    expect(
      (
        await call(parent, 'POST', '/children', {
          parent_id: otherParent.id,
          display_name: 'X',
          consent_given: true
        })
      ).status
    ).toBe(403)
  })

  test('each role only reaches the children it owns or is assigned', async () => {
    expect((await call(parent, 'GET', `/children/${child.id}`)).status).toBe(200)
    expect((await call(mentor, 'GET', `/children/${child.id}`)).status).toBe(200)
    expect((await call(admin, 'GET', `/children/${child.id}`)).status).toBe(200)
    expect((await call(otherParent, 'GET', `/children/${child.id}`)).status).toBe(404)
    expect((await call(otherMentor, 'GET', `/children/${child.id}`)).status).toBe(404)
    const list = await call(otherParent, 'GET', '/children')
    expect(list.body.items.find((item) => item.id === child.id)).toBeUndefined()
  })

  test('mentors cannot edit child profiles and parents cannot change status', async () => {
    expect(
      (await call(mentor, 'PATCH', `/children/${child.id}`, { display_name: 'Renamed' })).status
    ).toBe(403)
    expect(
      (await call(parent, 'PATCH', `/children/${child.id}`, { status: 'archived' })).status
    ).toBe(403)
    const updated = await call(parent, 'PATCH', `/children/${child.id}`, {
      sensory_settings: { sound: 'quiet' }
    })
    expect(updated.status).toBe(200)
    expect(updated.body.sensory_settings.sound).toBe('quiet')
  })

  test('reassigning a mentor moves access immediately', async () => {
    const moving = await makeChild(parent, admin, mentor)
    expect(
      (await call(admin, 'PUT', `/children/${moving.id}/mentor`, { mentor_id: otherMentor.id }))
        .status
    ).toBe(200)
    expect((await call(mentor, 'GET', `/children/${moving.id}`)).status).toBe(404)
    expect((await call(otherMentor, 'GET', `/children/${moving.id}`)).status).toBe(200)
  })

  test('only an active mentor can be assigned', async () => {
    expect(
      (await call(admin, 'PUT', `/children/${child.id}/mentor`, { mentor_id: parent.id })).status
    ).toBe(400)
  })

  test('assigned lessons must be published', async () => {
    const lesson = await makePublishedLesson(admin)
    expect(
      (await call(mentor, 'PUT', `/children/${child.id}/lessons`, { slugs: ['does-not-exist'] }))
        .status
    ).toBe(400)
    const assigned = await call(mentor, 'PUT', `/children/${child.id}/lessons`, {
      slugs: [lesson.slug]
    })
    expect(assigned.status).toBe(200)
    expect(assigned.body.assigned_lessons).toEqual([lesson.slug])
    expect(
      (await call(otherMentor, 'PUT', `/children/${child.id}/lessons`, { slugs: [] })).status
    ).toBe(404)
  })

  test('a child comes with the titles of its own published lessons', async () => {
    const lesson = await makePublishedLesson(admin)
    await call(mentor, 'PUT', `/children/${child.id}/lessons`, { slugs: [lesson.slug] })
    const seen = await call(parent, 'GET', `/children/${child.id}`)
    expect(seen.body.lessons).toEqual([
      { id: lesson.id, slug: lesson.slug, title: 'Test lesson', player: 'story', tag: null }
    ])
  })

  test('viewing a child is written to the audit log', async () => {
    await call(mentor, 'GET', `/children/${child.id}`)
    const log = await call(
      admin,
      'GET',
      `/audit?entity_type=child&entity_id=${child.id}&action=child.viewed&actor_id=${mentor.id}`
    )
    expect(log.body.total).toBeGreaterThan(0)
  })
})

describe('child photo', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64')

  test.if(mediaReady)('a parent adds, replaces and removes their child photo', async () => {
    expect((await call(parent, 'GET', `/children/${child.id}`)).body.photo_url).toBeNull()
    const added = await call(parent, 'PUT', `/children/${child.id}/photo`, { image_base64: jpeg })
    expect(added.status).toBe(200)
    expect(added.body.photo_url).toContain(`children/${child.id}/photo-`)
    expect(added.body.avatar_key).toBeUndefined()
    const learner = await call(parent, 'GET', `/learning/children/${child.id}`)
    expect(learner.body.photo_url).toContain(`children/${child.id}/photo-`)
    const removed = await call(parent, 'DELETE', `/children/${child.id}/photo`)
    expect(removed.status).toBe(200)
    expect(removed.body.photo_url).toBeNull()
    expect((await media.list({ prefix: `asset/children/${child.id}/` })).contents).toHaveLength(1)
  })

  test('only JPEG photos are kept', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64')
    const response = await call(parent, 'PUT', `/children/${child.id}/photo`, { image_base64: png })
    expect(response.status).toBe(400)
  })

  test('mentors and other parents cannot change a photo', async () => {
    const body = { image_base64: jpeg }
    expect((await call(mentor, 'PUT', `/children/${child.id}/photo`, body)).status).toBe(403)
    expect((await call(otherParent, 'PUT', `/children/${child.id}/photo`, body)).status).toBe(404)
    expect((await call(otherParent, 'DELETE', `/children/${child.id}/photo`)).status).toBe(404)
  })

  test('the photo key belongs to the child and changes with the picture', () => {
    const a = photoKey('c1', Buffer.from('a'))
    expect(a).toMatch(/^asset\/children\/c1\/photo-[0-9a-f]{16}\.jpg$/)
    expect(photoKey('c1', Buffer.from('b'))).not.toBe(a)
    expect(isJpeg(Buffer.from([0xff, 0xd8, 0xff]))).toBe(false)
    expect(isJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xdb]))).toBe(true)
  })
})

describe('child view', () => {
  const row = {
    id: 'c',
    pin_hash: 'secret',
    parent: { full_name: 'Priya', email: 'priya@example.com' },
    mentor: null,
    date_of_birth: new Date('2020-05-01T00:00:00Z'),
    consent_version: 'v2',
    consent_at: new Date('2026-01-01T00:00:00Z')
  }

  test('mentors get no parent email or consent record, and nobody gets the PIN', () => {
    const mentor = childView(row, 'mentor')
    expect(mentor).toMatchObject({ parent_email: null, has_pin: true, mentor_name: null })
    expect(mentor).not.toHaveProperty('consent_version')
    expect(mentor).not.toHaveProperty('pin_hash')
    const admin = childView(row, 'admin')
    expect(admin).toMatchObject({
      parent_email: 'priya@example.com',
      consent_version: 'v2',
      date_of_birth: '2020-05-01'
    })
    expect(admin).not.toHaveProperty('pin_hash')
  })
})
