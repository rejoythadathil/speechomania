import { ALL_LEVELS, NO_LEVEL } from '../constants/index.js'

const DAY = 86400000

export function weekKey(date) {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  return new Date(day - ((day.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10)
}

export const levelOf = (content) => content?.level ?? NO_LEVEL

export const rollupLevels = (level) => [level, ALL_LEVELS]

export function rollupRows(plays) {
  const rows = new Map()
  for (const play of plays) {
    const week = weekKey(play.completed_at)
    for (const level of rollupLevels(play.level)) {
      const id = `${play.child_id}|${week}|${level}`
      const row = rows.get(id) ?? { child_id: play.child_id, week, level, plays: 0, stars: 0 }
      row.plays += 1
      row.stars += play.stars
      rows.set(id, row)
    }
  }
  return [...rows.values()]
}
