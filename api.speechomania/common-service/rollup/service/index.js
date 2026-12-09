import { db } from '../../db/service/index.js'
import { NO_LEVEL, REBUILD_BATCH, REBUILD_TX } from '../constants/index.js'
import { levelOf, rollupLevels, rollupRows, weekKey } from '../utils/index.js'

export async function recordPlay(tx, { childId, timezone, completedAt, stars, content }) {
  const week = new Date(weekKey(completedAt, timezone))
  for (const level of rollupLevels(levelOf(content))) {
    await tx.play_weeks.upsert({
      where: { child_id_week_level: { child_id: childId, week, level } },
      create: { child_id: childId, week, level, plays: 1, stars },
      update: { plays: { increment: 1 }, stars: { increment: stars }, updated_at: new Date() }
    })
  }
}

async function completedPlays(tx) {
  const levels = new Map(
    (await tx.lessons.findMany({ select: { id: true, content: true } })).map((lesson) => [
      lesson.id,
      levelOf(lesson.content)
    ])
  )
  const plays = []
  let cursor
  for (;;) {
    const batch = await tx.attempts.findMany({
      where: { status: 'completed', completed_at: { not: null }, lesson_id: { not: null } },
      select: {
        id: true,
        child_id: true,
        lesson_id: true,
        completed_at: true,
        stars: true,
        child: { select: { timezone: true } }
      },
      orderBy: { id: 'asc' },
      take: REBUILD_BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {})
    })
    for (const { child, ...play } of batch)
      plays.push({
        ...play,
        timezone: child.timezone,
        level: levels.get(play.lesson_id) ?? NO_LEVEL
      })
    if (batch.length < REBUILD_BATCH) return plays
    cursor = batch.at(-1).id
  }
}

export function rebuildRollup() {
  return db.$transaction(async (tx) => {
    const rows = rollupRows(await completedPlays(tx)).map((row) => ({
      ...row,
      week: new Date(row.week)
    }))
    await tx.play_weeks.deleteMany({})
    for (let start = 0; start < rows.length; start += REBUILD_BATCH)
      await tx.play_weeks.createMany({ data: rows.slice(start, start + REBUILD_BATCH) })
    return rows.length
  }, REBUILD_TX)
}
