import { DEFAULT_TIMEZONE } from '../../db/constants/index.js'
import { ALL_LEVELS, NO_LEVEL } from '../constants/index.js'

const DAY = 86400000

const dayFormats = new Map()

export function localDay(date, zone) {
  if (!dayFormats.has(zone))
    dayFormats.set(
      zone,
      new Intl.DateTimeFormat('en-CA', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      })
    )
  return dayFormats.get(zone).format(date)
}

export function weekKey(date, zone = DEFAULT_TIMEZONE) {
  const day = new Date(`${localDay(date, zone)}T00:00:00Z`)
  return new Date(day - ((day.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10)
}

export const levelOf = (content) => content?.level ?? NO_LEVEL

export const rollupLevels = (level) => [level, ALL_LEVELS]

export function rollupRows(plays) {
  const rows = new Map()
  for (const play of plays) {
    const week = weekKey(play.completed_at, play.timezone)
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

export function weekKeys(now, count) {
  const last = new Date(weekKey(now))
  return Array.from({ length: count }, (_, index) =>
    new Date(last - (count - 1 - index) * 7 * DAY).toISOString().slice(0, 10)
  )
}

export function remarkSeries(keys, remarks) {
  const rows = new Map(keys.map((week) => [week, { week, shared: 0, internal: 0 }]))
  for (const remark of remarks) {
    const row = rows.get(weekKey(remark.created_at))
    if (row && remark.visibility in row) row[remark.visibility] += 1
  }
  return [...rows.values()]
}
