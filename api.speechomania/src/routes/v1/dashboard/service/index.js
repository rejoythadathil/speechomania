import { db } from '../../../../../common-service/db/service/index.js'
import { pageArray } from '../../../../../common-service/http/utils/index.js'
import { DELETION_REQUEST } from '../../account/constants/index.js'
import { ALL_LEVELS } from '../../../../../common-service/rollup/constants/index.js'
import { STALE_DAYS } from '../constants/index.js'
import { caseload, quietDays, rank, reasons, weekKey } from '../utils/index.js'

const childScope = (user) => (user.role === 'mentor' ? { mentor_id: user.id } : {})
const requestScope = (user) => (user.role === 'mentor' ? { requested_by: user.id } : {})

async function careRows(user) {
  const where = { deleted_at: null, status: 'active', ...childScope(user) }
  const [children, empty, latest] = await Promise.all([
    db.children.findMany({
      where,
      select: {
        id: true,
        display_name: true,
        mentor_id: true,
        created_at: true,
        mentor: { select: { full_name: true } }
      }
    }),
    db.children.findMany({
      where: { ...where, assigned_lessons: { equals: [] } },
      select: { id: true }
    }),
    db.remarks.groupBy({
      by: ['child_id'],
      where: { deleted_at: null, child: where },
      _max: { created_at: true }
    })
  ])
  const noLessons = new Set(empty.map((child) => child.id))
  const lastAt = new Map(latest.map((row) => [row.child_id, row._max.created_at]))
  const now = new Date()
  return children.map(({ mentor, ...child }) => {
    const last = lastAt.get(child.id) ?? null
    return {
      ...child,
      mentor_name: mentor?.full_name ?? null,
      lessons: noLessons.has(child.id) ? 0 : 1,
      last_remark_at: last,
      quiet_days: quietDays(last ?? child.created_at, now)
    }
  })
}

async function followUp(user) {
  const rows = await careRows(user)
  const items = rows
    .map((row) => ({
      id: row.id,
      display_name: row.display_name,
      mentor_name: row.mentor_name,
      last_remark_at: row.last_remark_at,
      reasons: reasons(row)
    }))
    .filter((item) => item.reasons.length)
    .sort((a, b) => rank(b) - rank(a))
  return { rows, items }
}

async function learningThisWeek(user) {
  return db.play_weeks.count({
    where: {
      level: ALL_LEVELS,
      week: new Date(weekKey(new Date())),
      child: { deleted_at: null, status: 'active', ...childScope(user) }
    }
  })
}

const pendingRequests = (user) =>
  db.change_requests.count({ where: { status: 'pending', ...requestScope(user) } })

async function parentSummary(user) {
  const [myChildren, sharedRemarks] = await Promise.all([
    db.children.count({ where: { parent_id: user.id, deleted_at: null } }),
    db.remarks.count({
      where: {
        visibility: 'shared',
        deleted_at: null,
        child: { parent_id: user.id, deleted_at: null }
      }
    })
  ])
  return { my_children: myChildren, shared_remarks: sharedRemarks }
}

export async function summary(user) {
  if (user.role === 'parent') return parentSummary(user)
  const [care, learning, pending, mentors] = await Promise.all([
    followUp(user),
    learningThisWeek(user),
    pendingRequests(user),
    user.role === 'admin'
      ? db.users.findMany({
          where: { role: 'mentor', deleted_at: null },
          select: { id: true, full_name: true }
        })
      : null
  ])
  const count = (code) =>
    care.items.filter((item) => item.reasons.some((reason) => reason.code === code)).length
  return {
    stale_days: STALE_DAYS,
    kpis: {
      children: care.rows.length,
      learning_this_week: learning,
      waiting_for_mentor: count('no_mentor'),
      needs_remark: count('no_recent_remark') + count('never_remarked'),
      no_lessons: count('no_lessons'),
      pending_requests: pending
    },
    follow_up_total: care.items.length,
    caseload: mentors ? caseload(care.rows, mentors) : null
  }
}

export async function followUpPage(user, window) {
  const { items } = await followUp(user)
  return pageArray(items, window)
}

const deletionRequests = () =>
  db.users.count({
    where: {
      role: 'parent',
      deleted_at: null,
      metadata: { path: [DELETION_REQUEST, 'status'], equals: 'pending' }
    }
  })

export async function badges(user) {
  if (user.role === 'parent') return {}
  const [care, pending, deletions] = await Promise.all([
    followUp(user),
    pendingRequests(user),
    user.role === 'admin' ? deletionRequests() : 0
  ])
  return {
    '/children': care.items.length,
    '/change-requests': pending,
    ...(user.role === 'admin' ? { '/people/parent': deletions } : {})
  }
}
