const dateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
})
const dateTimeFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit'
})

export function toDate(value) {
  const day = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(value)
}

export const formatDate = (value) => (value ? dateFormat.format(toDate(value)) : '—')
export const formatDateTime = (value) => (value ? dateTimeFormat.format(new Date(value)) : '—')

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export function age(dateOfBirth) {
  if (!dateOfBirth) return null
  const born = toDate(dateOfBirth)
  const now = new Date()
  let years = now.getFullYear() - born.getFullYear()
  if (now < new Date(now.getFullYear(), born.getMonth(), born.getDate())) years -= 1
  return years
}

export const titleCase = (text = '') =>
  text.replaceAll('_', ' ').replace(/^\w/, (char) => char.toUpperCase())
