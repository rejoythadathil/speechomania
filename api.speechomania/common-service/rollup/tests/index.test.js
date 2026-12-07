import { describe, expect, test } from 'bun:test'
import { db } from '../../db/service/index.js'
import { call, makeChild, makePublishedLesson, makeUser } from '../../../test/helpers.js'
import { rebuildRollup, recordPlay } from '../service/index.js'
import { levelOf, rollupRows, weekKey } from '../utils/index.js'

const rowsFor = (childIds) =>
  db.play_weeks.findMany({
    where: { child_id: { in: childIds } },
    select: { child_id: true, week: true, level: true, plays: true, stars: true },
    orderBy: [{ child_id: 'asc' }, { week: 'asc' }, { level: 'asc' }]
  })

describe('rollup rules', () => {
  test('weeks start on Monday in India unless a zone is given, and no level counts as none', () => {
    expect(weekKey(new Date('2026-12-06T18:29:00Z'))).toBe('2026-11-30')
    expect(weekKey(new Date('2026-12-06T18:30:00Z'))).toBe('2026-12-07')
    expect(weekKey(new Date('2026-12-06T23:30:00Z'), 'UTC')).toBe('2026-11-30')
    expect(levelOf({ level: 'violet' })).toBe('violet')
    expect(levelOf({})).toBe('none')
  })

  test('a week starts on the Monday where the child lives', () => {
    const sundayNightInNewYork = new Date('2026-12-07T03:00:00Z')
    expect(weekKey(sundayNightInNewYork, 'America/New_York')).toBe('2026-11-30')
    expect(weekKey(sundayNightInNewYork, 'Asia/Kolkata')).toBe('2026-12-07')
    expect(weekKey(new Date('2026-12-06T19:59:00Z'), 'Asia/Dubai')).toBe('2026-11-30')
    expect(weekKey(new Date('2026-12-06T20:00:00Z'), 'Asia/Tokyo')).toBe('2026-12-07')
  })

  test('every play adds to its level and to all', () => {
    const at = new Date('2026-12-08T10:00:00Z')
    expect(
      rollupRows([
        { child_id: 'c', completed_at: at, stars: 2, level: 'violet' },
        { child_id: 'c', completed_at: at, stars: 1, level: 'blue' }
      ])
    ).toEqual([
      { child_id: 'c', week: '2026-12-07', level: 'violet', plays: 1, stars: 2 },
      { child_id: 'c', week: '2026-12-07', level: 'all', plays: 2, stars: 3 },
      { child_id: 'c', week: '2026-12-07', level: 'blue', plays: 1, stars: 1 }
    ])
  })
})

describe('rollup storage', () => {
  test('live updates match a full rebuild, and rows go with the child', async () => {
    const admin = await makeUser('admin')
    const parent = await makeUser('parent')
    const child = await makeChild(parent, admin, null)
    const lesson = await makePublishedLesson(admin)
    const times = [new Date(), new Date(Date.now() - 8 * 86400000), new Date()]
    for (const completedAt of times) {
      await db.attempts.create({
        data: {
          child_id: child.id,
          lesson_id: lesson.id,
          status: 'completed',
          steps_total: 1,
          steps_completed: 1,
          stars: 1,
          completed_at: completedAt
        }
      })
      await recordPlay(db, { childId: child.id, completedAt, stars: 1, content: lesson.content })
    }
    const live = await rowsFor([child.id])
    expect(live).toHaveLength(4)
    expect(live.filter((row) => row.level === 'all').map((row) => row.plays)).toEqual([1, 2])
    await rebuildRollup()
    expect(await rowsFor([child.id])).toEqual(live)
    await db.attempts.deleteMany({ where: { child_id: child.id } })
    await db.children.delete({ where: { id: child.id } })
    expect(await rowsFor([child.id])).toEqual([])
    expect((await call(admin, 'GET', '/dashboard')).status).toBe(200)
  })
})
