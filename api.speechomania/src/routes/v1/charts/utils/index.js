import { ALL_LEVELS } from '../../../../../common-service/rollup/constants/index.js'
import { LESSON_LEVELS } from '../../lessons/constants/index.js'
import { CACHE_PREFIX, WEEK_LABEL } from '../constants/index.js'

const valueAt = (values, path) =>
  path.split('.').reduce((value, part) => (value == null ? value : value[part]), values)

export const fill = (template, values) =>
  template?.replace(/\{([a-z_.]+)\}/g, (match, path) => valueAt(values, path) ?? match) ?? null

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export function filterOptions(config, role) {
  const { filters } = config
  return {
    period: {
      type: 'select',
      label: 'Period',
      default: filters.period.default,
      options: filters.period.options.map((weeks) => ({ value: weeks, label: `${weeks} weeks` }))
    },
    ...(filters.level
      ? {
          level: {
            type: 'select',
            label: 'Level',
            default: filters.level.default,
            options: [ALL_LEVELS, ...LESSON_LEVELS].map((level) => ({
              value: level,
              label: level === ALL_LEVELS ? 'All levels' : capitalise(level)
            }))
          }
        }
      : {}),
    ...(filters.mentor?.roles.includes(role)
      ? { mentor: { type: 'person', label: 'Mentor', role: 'mentor', default: null } }
      : {})
  }
}

export function playSeries(keys, groups) {
  const byWeek = new Map(groups.map((group) => [group.week, group]))
  return keys.map((week) => ({
    week,
    children: byWeek.get(week)?.children ?? 0,
    games: byWeek.get(week)?.games ?? 0
  }))
}

export function playStats(series, children) {
  return { last: series.at(-1), previous: series.at(-2) ?? series.at(-1), children }
}

export function remarkStats(series) {
  const shared = series.reduce((sum, week) => sum + week.shared, 0)
  const total = shared + series.reduce((sum, week) => sum + week.internal, 0)
  return { shared, total, shared_percent: total ? Math.round((shared / total) * 100) : 0 }
}

export function chartView(config, series, stats, applied) {
  const label = (week) => WEEK_LABEL.format(new Date(week))
  const meta = config.metadata
  const values = { ...stats, period: applied.period }
  return {
    key: config.key,
    title: config.title,
    description: fill(config.description, values),
    unit: meta.unit,
    height: meta.height,
    filters: applied,
    series: config.series
      .filter((item) => item.chart)
      .map(({ key, label: name, color }) => ({ key, label: name, color })),
    headline: meta.headline
      ? { value: fill(meta.headline.value, values), text: fill(meta.headline.text, values) }
      : null,
    rows: series.map((row) => ({
      key: row.week,
      label: label(row.week),
      detail: fill(meta.detail ?? 'week of {label}', { ...row, label: label(row.week) }),
      values: Object.fromEntries(
        config.series.filter((item) => item.chart).map((item) => [item.key, row[item.key]])
      )
    })),
    table: {
      columns: ['Week of', ...config.series.map((item) => item.label)],
      rows: series.map((row) => [label(row.week), ...config.series.map((item) => row[item.key])])
    }
  }
}

export function cacheKey(config, user, applied) {
  const scope = user.role === 'mentor' ? user.id : 'all'
  const filters = Object.keys(applied)
    .sort()
    .map((name) => `${name}=${applied[name] ?? ''}`)
    .join('&')
  return `${CACHE_PREFIX}:${config.key}:${scope}:${filters}`
}
