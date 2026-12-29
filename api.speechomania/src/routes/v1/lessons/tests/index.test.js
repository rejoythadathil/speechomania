import { beforeAll, describe, expect, test } from 'bun:test'
import { db } from '../../../../../common-service/db/service/index.js'
import { call, makePublishedLesson, makeUser } from '../../../../../test/helpers.js'
import { editedInAdmin } from '../service/index.js'
import { catalogOf, learnCards, versionSummary } from '../utils/index.js'
import { perPlay } from '../../../../../common-service/lesson-play/utils/index.js'
import { audioKey, voiceReady } from '../../../../../common-service/voice/service/index.js'
import { media } from '../../../../../common-service/storage/service/index.js'
import { removeDemo } from '../../../../../seeds/demo-remove.js'

let admin, mentor, parent

beforeAll(async () => {
  admin = await makeUser('admin')
  mentor = await makeUser('mentor')
  parent = await makeUser('parent')
})

describe('lessons', () => {
  test('only admins create lessons; drafts are hidden from others', async () => {
    expect(
      (await call(mentor, 'POST', '/lessons', { slug: 'mentor-lesson', title: 'X' })).status
    ).toBe(403)
    const draft = await call(admin, 'POST', '/lessons', {
      slug: `draft-${crypto.randomUUID().slice(0, 8)}`,
      title: 'Draft'
    })
    expect(draft.status).toBe(201)
    expect(draft.body.status).toBe('draft')
    expect((await call(parent, 'GET', `/lessons/${draft.body.id}`)).status).toBe(404)
    expect((await call(admin, 'POST', `/lessons/${draft.body.id}/publish`)).status).toBe(400)
  })

  test('a lesson needs at least 5 activities to publish', async () => {
    const steps = (length) => Array.from({ length }, (_, index) => ({ text: `Page ${index}` }))
    const short = await call(admin, 'POST', '/lessons', {
      slug: `short-${crypto.randomUUID().slice(0, 8)}`,
      title: 'Short',
      content: { steps: steps(4) }
    })
    const refused = await call(admin, 'POST', `/lessons/${short.body.id}/publish`)
    expect(refused.status).toBe(400)
    expect(refused.body.error.message).toContain('at least 5 activities')
    const twelve = await call(admin, 'POST', '/lessons', {
      slug: `twelve-${crypto.randomUUID().slice(0, 8)}`,
      title: 'Twelve',
      content: { steps: steps(12) }
    })
    expect((await call(admin, 'POST', `/lessons/${twelve.body.id}/publish`)).status).toBe(200)
  })

  test('a Which one? game takes up to six pictures, in a fixed order and without labels', async () => {
    const step = (count) => ({
      text: 'Find the red one.',
      choices: ['red', 'yellow', 'green', 'blue', 'orange', 'pink', 'grey'].slice(0, count),
      art: ['apple', 'banana', 'frog', 'car', 'blowfish', 'pig', 'elephant'].slice(0, count),
      answer: 'red'
    })
    const create = (count) =>
      call(admin, 'POST', '/lessons', {
        slug: `colours-${crypto.randomUUID().slice(0, 8)}`,
        title: 'Colours',
        content: { player: 'choose', ordered: true, labels: false, steps: [step(count)] }
      })
    const six = await create(6)
    expect(six.status).toBe(201)
    expect(six.body.content).toMatchObject({ ordered: true, labels: false })
    expect((await create(7)).status).toBe(400)
  })

  test('a lesson keeps a pool and shows a set number of activities in each play', async () => {
    const steps = Array.from({ length: 20 }, (_, index) => ({ text: `Card ${index}` }))
    expect(perPlay({ player: 'cards', steps })).toBe(20)
    expect(perPlay({ player: 'cards', rounds: 5, steps })).toBe(5)
    expect(perPlay({ player: 'cards', rounds: 40, steps })).toBe(20)
    expect(perPlay({ player: 'match', rounds: 2, steps })).toBe(6)
    expect(perPlay({ player: 'story', rounds: 2, steps })).toBe(20)
    const cards = steps.map((step) => ({ ...step, art: ['apple'] }))
    const make = (rounds) =>
      call(admin, 'POST', '/lessons', {
        slug: `pool-${crypto.randomUUID().slice(0, 8)}`,
        title: 'Pool',
        content: { player: 'cards', rounds, steps: cards }
      })
    const five = await make(5)
    expect(five.body).toMatchObject({ step_count: 20, per_play: 5 })
    expect((await call(admin, 'POST', `/lessons/${five.body.id}/publish`)).status).toBe(200)
    const four = await make(4)
    expect((await call(admin, 'POST', `/lessons/${four.body.id}/publish`)).status).toBe(400)
  })

  test('only admins record voice, only into a draft, reusing stored lines', async () => {
    const lesson = await makePublishedLesson(admin)
    expect((await call(mentor, 'POST', `/lessons/${lesson.id}/voice`)).status).toBe(403)
    if (!voiceReady) return
    expect((await call(admin, 'POST', `/lessons/${lesson.id}/voice`)).status).toBe(409)
    const text = `Voice test ${crypto.randomUUID()}`
    const base = audioKey(text).replace(/\.mp3$/, '')
    await media.write(`${base}.mp3`, 'mp3')
    await media.write(`${base}.json`, JSON.stringify({ duration: 1, words: [] }))
    const draft = await call(admin, 'POST', '/lessons', {
      slug: `voice-${crypto.randomUUID().slice(0, 8)}`,
      title: 'Voice',
      content: { steps: [{ text }] }
    })
    const voiced = await call(admin, 'POST', `/lessons/${draft.body.id}/voice`)
    expect(voiced.status).toBe(200)
    expect(voiced.body.voiced).toEqual({ lines: 1, generated: 0 })
    expect(voiced.body.content.steps[0].audio.key).toBe(`${base}.mp3`)
    await media.delete(`${base}.mp3`)
    await media.delete(`${base}.json`)
  })

  test('a draft opened with signed voice and picture links saves back without them', async () => {
    const audio = { key: 'asset/voices/v/m/0123456789abcdef01234567.mp3', duration: 1, words: [] }
    const draft = await call(admin, 'POST', '/lessons', {
      slug: `signed-${crypto.randomUUID().slice(0, 8)}`,
      title: 'Signed',
      content: { lines: { intro: { text: 'Hi', audio } }, steps: [{ text: 'One', audio }] }
    })
    const signed = {
      lines: { intro: { text: 'Hi', audio: { ...audio, url: 'https://media/x.mp3?sig' } } },
      steps: [{ text: 'One', audio: { ...audio, url: 'https://media/x.mp3?sig' }, image_url: 'u' }]
    }
    const saved = await call(admin, 'PATCH', `/lessons/${draft.body.id}`, { content: signed })
    expect(saved.status).toBe(200)
    if (media) expect(saved.body.content.steps[0].audio.url).toStartWith('http')
    const row = await db.lessons.findUnique({ where: { id: draft.body.id } })
    expect(row.content.steps[0]).toEqual({ text: 'One', audio })
    expect(row.content.lines.intro.audio).toEqual(audio)
  })

  test('a lesson edited in the admin screens is marked so the lesson sync keeps it', async () => {
    const lesson = await makePublishedLesson(admin)
    expect(await editedInAdmin(lesson.slug)).toBe(false)
    const draft = await call(admin, 'POST', `/lessons/${lesson.id}/draft`)
    expect(await editedInAdmin(lesson.slug)).toBe(false)
    await call(admin, 'PATCH', `/lessons/${draft.body.id}`, { title: 'Chitra’s version' })
    expect(await editedInAdmin(lesson.slug)).toBe(true)
  })

  test('saving a draft with nothing changed is not an admin edit', async () => {
    const lesson = await makePublishedLesson(admin)
    const draft = await call(admin, 'POST', `/lessons/${lesson.id}/draft`)
    const same = await call(admin, 'PATCH', `/lessons/${draft.body.id}`, {
      title: draft.body.title,
      content: draft.body.content
    })
    expect(same.status).toBe(200)
    expect(await editedInAdmin(lesson.slug)).toBe(false)
  })

  test('changing the check on the published version carries to its open draft', async () => {
    const lesson = await makePublishedLesson(admin)
    const draft = await call(admin, 'POST', `/lessons/${lesson.id}/draft`)
    await call(admin, 'PATCH', `/lessons/${lesson.id}/check`, { enabled: true, questions: 3 })
    const published = await call(admin, 'POST', `/lessons/${draft.body.id}/publish`)
    expect(published.body.check).toEqual({ questions: 3 })
  })

  test('deleted drafts are not versions, and an older draft cannot replace a newer version', async () => {
    const v1 = await makePublishedLesson(admin)
    const v2 = await call(admin, 'POST', `/lessons/${v1.id}/draft`)
    await call(admin, 'DELETE', `/lessons/${v2.body.id}`)
    const versions = await call(admin, 'GET', `/lessons/${v1.id}/versions`)
    expect(versions.body.items.map((row) => row.version)).toEqual([1])
    const list = await call(admin, 'GET', '/lessons', undefined, { q: v1.slug })
    expect(list.body.items[0].version_count).toBe(1)
    const v3 = await call(admin, 'POST', `/lessons/${v1.id}/draft`)
    expect(v3.body.version).toBe(3)
    await call(admin, 'POST', `/lessons/${v3.body.id}/publish`)
    await db.lessons.update({ where: { id: v2.body.id }, data: { status: 'draft' } })
    const stale = await call(admin, 'POST', `/lessons/${v2.body.id}/publish`)
    expect(stale.status).toBe(409)
    expect(stale.body.error.message).toContain('newer version')
  })

  test('a new lesson can reuse the slug of a deleted one', async () => {
    const slug = `reuse-${crypto.randomUUID().slice(0, 8)}`
    const first = await call(admin, 'POST', '/lessons', { slug, title: 'First' })
    await call(admin, 'DELETE', `/lessons/${first.body.id}`)
    const again = await call(admin, 'POST', '/lessons', { slug, title: 'Again' })
    expect(again.status).toBe(201)
    expect(again.body.version).toBe(2)
  })

  test('publishing a draft made from an archived lesson leaves one current row', async () => {
    const v1 = await makePublishedLesson(admin)
    await call(admin, 'DELETE', `/lessons/${v1.id}`)
    const v2 = await call(admin, 'POST', `/lessons/${v1.id}/draft`)
    await call(admin, 'POST', `/lessons/${v2.body.id}/publish`)
    const list = await call(admin, 'GET', '/lessons', undefined, { q: v1.slug })
    expect(list.body.items.map((row) => row.id)).toEqual([v2.body.id])
  })

  test('lesson audio and picture keys must point at lesson files', async () => {
    const create = (step) =>
      call(admin, 'POST', '/lessons', {
        slug: `keys-${crypto.randomUUID().slice(0, 8)}`,
        title: 'Keys',
        content: { steps: [step] }
      })
    expect((await create({ text: 'A', image_key: 'asset/pictures/red.jpg' })).status).toBe(201)
    expect((await create({ text: 'A', image_key: 'pg-dump/latest.sql' })).status).toBe(400)
    expect((await create({ text: 'A', image_key: 'asset/pictures/../../backup/x' })).status).toBe(
      400
    )
    const audio = { key: 'asset/voices/../../x.mp3', duration: 1, words: [] }
    expect((await create({ text: 'A', audio })).status).toBe(400)
  })

  test('publishing a new version supersedes the old one', async () => {
    const v1 = await makePublishedLesson(admin)
    expect(
      (await call(admin, 'PATCH', `/lessons/${v1.id}`, { title: 'Edit published' })).status
    ).toBe(409)
    const v2 = await call(admin, 'POST', `/lessons/${v1.id}/draft`)
    expect(v2.body.version).toBe(2)
    expect((await call(admin, 'POST', `/lessons/${v1.id}/draft`)).status).toBe(409)
    await call(admin, 'PATCH', `/lessons/${v2.body.id}`, { title: 'Version two' })
    expect((await call(admin, 'POST', `/lessons/${v2.body.id}/publish`)).body.status).toBe(
      'published'
    )
    const versions = await call(admin, 'GET', `/lessons/${v1.id}/versions`)
    expect(versions.body.items.map((row) => row.status)).toEqual(['published', 'superseded'])
    expect((await call(parent, 'GET', `/lessons/${v1.id}`)).status).toBe(404)
  })

  test('the admin list shows one current row per lesson with its version count', async () => {
    const v1 = await makePublishedLesson(admin)
    const v2 = await call(admin, 'POST', `/lessons/${v1.id}/draft`)
    await call(admin, 'POST', `/lessons/${v2.body.id}/publish`)
    await call(admin, 'POST', `/lessons/${v2.body.id}/draft`)
    const list = await call(admin, 'GET', '/lessons', undefined, { q: v1.slug })
    expect(list.body.total).toBe(1)
    expect(list.body.items[0]).toMatchObject({
      id: v2.body.id,
      status: 'published',
      version_count: 3,
      has_draft: true
    })
    const old = await call(admin, 'GET', '/lessons', undefined, {
      q: v1.slug,
      status: 'superseded'
    })
    expect(old.body.items.map((row) => row.id)).toEqual([v1.id])
    const mentorList = await call(mentor, 'GET', '/lessons', undefined, { q: v1.slug })
    expect(mentorList.body.items.map((row) => row.id)).toEqual([v2.body.id])
  })

  test('only admins switch the end-of-lesson check, and new versions keep it', async () => {
    const lesson = await makePublishedLesson(admin)
    expect(
      (await call(mentor, 'PATCH', `/lessons/${lesson.id}/check`, { enabled: true })).status
    ).toBe(403)
    expect(
      (await call(admin, 'PATCH', `/lessons/${lesson.id}/check`, { enabled: true, questions: 4 }))
        .status
    ).toBe(400)
    const on = await call(admin, 'PATCH', `/lessons/${lesson.id}/check`, {
      enabled: true,
      questions: 3
    })
    expect(on.body.check).toEqual({ questions: 3 })
    const draft = await call(admin, 'POST', `/lessons/${lesson.id}/draft`)
    expect(draft.body.check).toEqual({ questions: 3 })
    const off = await call(admin, 'PATCH', `/lessons/${lesson.id}/check`, { enabled: false })
    expect(off.body.check).toBeNull()
  })

  test('only a flashcard lesson has learn cards, each written out', () => {
    expect(learnCards({ player: 'story', steps: [{ text: 'Hi' }] })).toEqual([])
    expect(
      learnCards({ player: 'bubbles', steps: [{ art: ['duck'], answer: 'this', text: 'Pop' }] })
    ).toEqual([])
    expect(
      learnCards({
        player: 'cards',
        steps: [
          {
            text: 'The cat is in the box.',
            art: ['cat', 'box'],
            keys: ['in'],
            layout: 'in'
          }
        ]
      })
    ).toEqual([
      {
        text: 'The cat is in the box.',
        audio: null,
        art: ['cat', 'box'],
        keys: ['in'],
        colours: [],
        layout: 'in',
        sizes: []
      }
    ])
  })

  test('a flashcard lesson checks its cards', async () => {
    const card = (extra) => ({ text: 'The cat is in the box.', art: ['cat', 'box'], ...extra })
    const create = (step) =>
      call(admin, 'POST', '/lessons', {
        slug: `cards-${crypto.randomUUID().slice(0, 8)}`,
        title: 'Cards',
        content: { player: 'cards', steps: [step] }
      })
    expect((await create(card({ layout: 'in', keys: ['in'], colours: ['blue'] }))).status).toBe(201)
    expect((await create(card({ layout: 'in', art: ['cat'] }))).status).toBe(400)
    expect((await create(card({ keys: ['in'], colours: ['blue', 'red'] }))).status).toBe(400)
    expect((await create(card({ layout: 'sideways' }))).status).toBe(400)
    expect((await create({ text: 'No picture' })).status).toBe(400)
  })

  test('the catalog lists each recorded line with its library file', () => {
    const file = `asset/voices/v/m/${'b'.repeat(24)}.mp3`
    const catalog = catalogOf(
      { slug: 's', title: 'T', version: 3, content: { level: 'red' }, published_at: null },
      [{ text: 'Hi', audio: { key: file } }, { text: 'Not yet recorded' }]
    )
    expect(catalog).toMatchObject({ slug: 's', version: 3, level: 'red' })
    expect(catalog.lines).toEqual([{ text: 'Hi', file }])
  })

  test('versionSummary counts versions and spots a draft', () => {
    const counts = [
      { slug: 'a', status: 'published', _count: { _all: 1 } },
      { slug: 'a', status: 'superseded', _count: { _all: 2 } },
      { slug: 'b', status: 'draft', _count: { _all: 1 } }
    ]
    expect(versionSummary(counts, 'a')).toEqual({ version_count: 3, has_draft: false })
    expect(versionSummary(counts, 'b')).toEqual({ version_count: 1, has_draft: true })
    expect(versionSummary(counts, 'c')).toEqual({ version_count: 0, has_draft: false })
  })

  test('the list says which game each lesson is, and parents only see assigned lessons', async () => {
    const lesson = await makePublishedLesson(admin)
    const list = await call(mentor, 'GET', '/lessons', undefined, { q: lesson.slug })
    expect(list.body.items[0]).toMatchObject({ id: lesson.id, player: 'story', step_count: 15 })
    expect((await call(parent, 'GET', '/lessons', undefined, { q: lesson.slug })).body.total).toBe(
      0
    )
  })

  test('duplicate slugs are rejected', async () => {
    const lesson = await makePublishedLesson(admin)
    expect(
      (await call(admin, 'POST', '/lessons', { slug: lesson.slug, title: 'Copy' })).status
    ).toBe(409)
  })

  test('the app database role cannot change the audit log', async () => {
    const error = await db.audit_logs.deleteMany().catch((e) => e)
    expect(error.meta.driverAdapterError.cause.originalCode).toBe('42501')
  })

  test('the demo can be removed by the app role, keeping the audit log', async () => {
    const demoUser = (role) =>
      db.users.create({
        data: {
          email: `demo.${role}.${crypto.randomUUID().slice(0, 8)}@test.speechomania.local`,
          full_name: `Demo ${role}`,
          role,
          metadata: { demo: true }
        }
      })
    const mentorRow = await demoUser('mentor')
    const parentRow = await demoUser('parent')
    const child = await db.children.create({
      data: {
        parent_id: parentRow.id,
        mentor_id: mentorRow.id,
        display_name: 'Demo child',
        consent_version: 'test',
        metadata: { demo: true }
      }
    })
    await db.audit_logs.create({
      data: {
        actor_id: mentorRow.id,
        action: 'child.viewed',
        entity_type: 'child',
        entity_id: child.id,
        metadata: { demo: true }
      }
    })
    const counts = await removeDemo(db)
    expect(counts).toMatchObject({ users: 2, children: 1 })
    expect(await db.children.count({ where: { id: child.id } })).toBe(0)
    expect(await db.users.count({ where: { id: parentRow.id } })).toBe(0)
    const kept = await db.users.findUnique({ where: { id: mentorRow.id } })
    expect(kept).toMatchObject({ status: 'disabled', firebase_uid: null })
    expect(kept.deleted_at).not.toBeNull()
    expect(kept.metadata.demo).toBeUndefined()
    expect(await db.audit_logs.count({ where: { actor_id: mentorRow.id } })).toBe(1)
  })
})

describe('change requests', () => {
  test('mentor requests a change; admin approval creates a draft', async () => {
    const lesson = await makePublishedLesson(admin)
    expect((await call(parent, 'POST', '/change-requests', {})).status).toBe(403)
    const created = await call(mentor, 'POST', '/change-requests', {
      lesson_id: lesson.id,
      reason: 'Children find step one too fast',
      proposed_change: { summary: 'Split step one into two', step_index: 0 }
    })
    expect(created.status).toBe(201)
    expect(
      (
        await call(mentor, 'POST', `/change-requests/${created.body.id}/review`, {
          decision: 'approve'
        })
      ).status
    ).toBe(403)
    const approved = await call(admin, 'POST', `/change-requests/${created.body.id}/review`, {
      decision: 'approve'
    })
    expect(approved.body.status).toBe('approved')
    const draft = await call(admin, 'GET', `/lessons/${approved.body.metadata.draft_lesson_id}`)
    expect(draft.body.status).toBe('draft')
    expect(draft.body.version).toBe(2)
    expect(
      (
        await call(admin, 'POST', `/change-requests/${created.body.id}/review`, {
          decision: 'reject',
          review_note: 'x'
        })
      ).status
    ).toBe(409)
  })

  test('rejecting needs a note, and mentors only see their own requests', async () => {
    const lesson = await makePublishedLesson(admin)
    const { body } = await call(mentor, 'POST', '/change-requests', {
      lesson_id: lesson.id,
      reason: 'r',
      proposed_change: { summary: 's' }
    })
    expect(
      (await call(admin, 'POST', `/change-requests/${body.id}/review`, { decision: 'reject' }))
        .status
    ).toBe(400)
    const other = await makeUser('mentor')
    expect((await call(other, 'GET', '/change-requests')).body.total).toBe(0)
  })
})
