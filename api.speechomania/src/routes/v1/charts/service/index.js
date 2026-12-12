import { valkey } from '../../../../../common-service/cache/service/index.js'
import { db } from '../../../../../common-service/db/service/index.js'
import { invalidFields } from '../../../../../common-service/http/exception/index.js'
import { logger } from '../../../../../common-service/logger/service/index.js'
import { ALL_LEVELS } from '../../../../../common-service/rollup/constants/index.js'
import { remarkSeries, weekKeys } from '../../../../../common-service/rollup/utils/index.js'
import { chartNotFound } from '../exception/index.js'
import { chartConfig, chartQuery } from '../validation/index.js'
import {
  cacheKey,
  chartView,
  fill,
  filterOptions,
  playSeries,
  playStats,
  remarkStats
} from '../utils/index.js'

const DAY = 86400000

const childScope = (user, applied) =>
  user.role === 'mentor'
    ? { mentor_id: user.id }
    : applied.mentor
      ? { mentor_id: applied.mentor }
      : {}

async function playsByWeek(user, applied) {
  const keys = weekKeys(new Date(), applied.period)
  const scope = childScope(user, applied)
  const [groups, children] = await Promise.all([
    db.play_weeks.groupBy({
      by: ['week'],
      where: {
        level: applied.level ?? ALL_LEVELS,
        week: { gte: new Date(keys[0]) },
        child: { deleted_at: null, status: 'active', ...scope }
      },
      _count: { _all: true },
      _sum: { plays: true }
    }),
    db.children.count({ where: { deleted_at: null, status: 'active', ...scope } })
  ])
  const series = playSeries(
    keys,
    groups.map((group) => ({
      week: group.week.toISOString().slice(0, 10),
      children: group._count._all,
      games: group._sum.plays ?? 0
    }))
  )
  return { series, stats: playStats(series, children) }
}

async function remarksByWeek(user, applied) {
  const keys = weekKeys(new Date(), applied.period)
  const remarks = await db.remarks.findMany({
    where: {
      deleted_at: null,
      created_at: { gte: new Date(Date.parse(keys[0]) - DAY) },
      ...(user.role === 'mentor' ? { author_id: user.id } : {})
    },
    select: { created_at: true, visibility: true }
  })
  const series = remarkSeries(keys, remarks)
  return { series, stats: remarkStats(series) }
}

const SOURCE = { plays_by_week: playsByWeek, remarks_by_week: remarksByWeek }

async function configs() {
  const rows = await db.dashboard_charts.findMany({
    where: { status: 'active' },
    orderBy: [{ position: 'asc' }, { key: 'asc' }]
  })
  return rows.flatMap((row) => {
    const { value, error } = chartConfig.validate(row)
    if (!error) return [value]
    logger.error({ chart: row.key, err: error.message }, 'chart config is invalid')
    return []
  })
}

export async function listCharts(user) {
  const charts = (await configs()).filter((config) => config.roles.includes(user.role))
  return {
    items: charts.map((config) => ({
      key: config.key,
      title: config.title,
      description: fill(config.description, { period: config.filters.period.default }),
      filters: filterOptions(config, user.role)
    }))
  }
}

const inFlight = new Map()

async function cached(key, seconds, compute) {
  if (!seconds) return compute()
  try {
    const hit = await valkey.get(key)
    if (hit) return JSON.parse(hit)
  } catch (error) {
    logger.warn({ err: error }, 'chart cache unavailable')
  }
  if (inFlight.has(key)) return inFlight.get(key)
  const pending = compute()
    .then(async (fresh) => {
      try {
        await valkey.send('SET', [key, JSON.stringify(fresh), 'EX', String(seconds)])
      } catch (error) {
        logger.warn({ err: error }, 'chart cache unavailable')
      }
      return fresh
    })
    .finally(() => inFlight.delete(key))
  inFlight.set(key, pending)
  return pending
}

export async function chart(user, key, query) {
  const config = (await configs()).find(
    (item) => item.key === key && item.roles.includes(user.role)
  )
  if (!config) throw chartNotFound()
  const { value: applied, error } = chartQuery(config, user.role).validate(query, {
    abortEarly: false,
    convert: true
  })
  if (error)
    throw invalidFields(
      error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message.replaceAll('"', '')
      }))
    )
  const cacheId = `${cacheKey(config, user, applied)}:${config.updated_at.getTime()}`
  return cached(cacheId, config.cache_seconds, async () => {
    const { series, stats } = await SOURCE[config.source](user, applied)
    return chartView(config, series, stats, applied)
  })
}
