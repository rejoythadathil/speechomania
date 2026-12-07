import { db } from '../../db/service/index.js'
import { REBUILD_BATCH, REBUILD_TX } from '../constants/index.js'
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

async function completedPlays() {
  const levels = new Map(
    (await db.lessons.findMany({ select: { id: true, content: true } })).map((lesson) => [
      lesson.id,
      levelOf(lesson.content)
    ])
  )
  const plays = []
  let cursor
  for (;;) {
    const batch = await db.attempts.findMany({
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
      plays.push({ ...play, timezone: child.timezone, level: levels.get(play.lesson_id) })
    if (batch.length < REBUILD_BATCH) return plays
    cursor = batch.at(-1).id
  }
}

export async function rebuildRollup() {
  const rows = rollupRows(await completedPlays()).map((row) => ({
    ...row,
    week: new Date(row.week)
  }))
  await db.$transaction(async (tx) => {
    await tx.play_weeks.deleteMany({})
    for (let start = 0; start < rows.length; start += REBUILD_BATCH)
      await tx.play_weeks.createMany({ data: rows.slice(start, start + REBUILD_BATCH) })
  }, REBUILD_TX)
  return rows.length
}
