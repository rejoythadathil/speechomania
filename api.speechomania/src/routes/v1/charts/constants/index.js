export const SOURCES = ['plays_by_week', 'remarks_by_week']

export const CHART_ROLES = ['admin', 'mentor']

export const CHART_COLOURS = ['blue', 'violet', 'warn', 'good', 'info', 'danger']

export const CACHE_PREFIX = 'chart'

export const MAX_PERIOD_WEEKS = 104

export const WEEK_LABEL = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC'
})
