import { beforeAll, describe, expect, test } from 'bun:test'
import { call, makePublishedLesson, makeUser } from '../../../../../test/helpers.js'

let admin, mentor, otherMentor, parent, lesson

const suggest = async (by = mentor) =>
  (
    await call(by, 'POST', '/change-requests', {
      lesson_id: lesson.id,
      reason: 'Too long',
      proposed_change: { summary: 'Shorter sentences' }
    })
  ).body

beforeAll(async () => {
  admin = await makeUser('admin')
  mentor = await makeUser('mentor')
  otherMentor = await makeUser('mentor')
  parent = await makeUser('parent')
  lesson = await makePublishedLesson(admin)
})

describe('change requests', () => {
  test('a mentor sees only their own suggestions and parents see none', async () => {
    const mine = await suggest()
    const theirs = await suggest(otherMentor)
    const ids = (
      await call(mentor, 'GET', '/change-requests', undefined, { page_size: 100 })
    ).body.items.map((request) => request.id)
    expect(ids).toContain(mine.id)
    expect(ids).not.toContain(theirs.id)
    expect((await call(parent, 'GET', '/change-requests')).status).toBe(403)
    expect(
      (await call(mentor, 'POST', `/change-requests/${theirs.id}/review`, { decision: 'approve' }))
        .status
    ).toBe(403)
  })

  test('a blank note cannot reject a suggestion', async () => {
    const request = await suggest()
    for (const note of ['', '   '])
      expect(
        (
          await call(admin, 'POST', `/change-requests/${request.id}/review`, {
            decision: 'reject',
            review_note: note
          })
        ).status
      ).toBe(400)
    const approved = await call(admin, 'POST', `/change-requests/${request.id}/review`, {
      decision: 'approve',
      review_note: ''
    })
    expect(approved.status).toBe(200)
  })

  test('a suggestion points at the published version of its lesson after a republish', async () => {
    const own = await makePublishedLesson(admin)
    const request = (
      await call(mentor, 'POST', '/change-requests', {
        lesson_id: own.id,
        reason: 'r',
        proposed_change: { summary: 's' }
      })
    ).body
    const approved = await call(admin, 'POST', `/change-requests/${request.id}/review`, {
      decision: 'approve'
    })
    const draftId = approved.body.metadata.draft_lesson_id
    expect((await call(admin, 'POST', `/lessons/${draftId}/publish`)).status).toBe(200)
    const listed = (
      await call(mentor, 'GET', '/change-requests', undefined, { page_size: 100 })
    ).body.items.find((item) => item.id === request.id)
    expect(listed.lesson_id).toBe(own.id)
    expect(listed.current_lesson_id).toBe(draftId)
    expect((await call(mentor, 'GET', `/lessons/${listed.current_lesson_id}`)).status).toBe(200)
  })

  test('a suggestion can be sent without a reason', async () => {
    const res = await call(mentor, 'POST', '/change-requests', {
      lesson_id: lesson.id,
      proposed_change: { summary: 'Slower answer voice' }
    })
    expect(res.status).toBe(201)
    expect(res.body.reason).toBe('')
  })
})
