import { db } from '../../../../../common-service/db/service/index.js'
import { isoDate, pageArray, pageOf } from '../../../../../common-service/http/utils/index.js'
import { photoUrl } from '../../children/utils/index.js'
import { DELETION_REQUEST } from '../../account/constants/index.js'
import { ALL_LEVELS } from '../../../../../common-service/rollup/constants/index.js'
import { childScope, requestScope } from '../../../../../common-service/scope/utils/index.js'
import { RECENT_MS, STALE_DAYS } from '../constants/index.js'
import { caseload, playTotals, quietDays, rank, reasons, weekKey } from '../utils/index.js'

async function careRows(user) {
  const where = { deleted_at: null, status: 'active', ...childScope(user) }
  const [children, empty] = await Promise.all([
    db.children.findMany({
      where,
      select: {
        id: true,
        display_name: true,
        mentor_id: true,
        created_at: true,
        last_remark_at: true,
        mentor: { select: { full_name: true } }
      }
    }),
    db.children.findMany({
      where: { ...where, assigned_lessons: { equals: [] } },
      select: { id: true }
    })
  ])
  const noLessons = new Set(empty.map((child) => child.id))
  const now = new Date()
  return children.map(({ mentor, ...child }) => ({
    ...child,
    mentor_name: mentor?.full_name ?? null,
    lessons: noLessons.has(child.id) ? 0 : 1,
    quiet_days: quietDays(child.last_remark_at ?? child.created_at, now)
  }))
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

export async function familyProgress(user, window) {
  const page = await pageOf(
    db.children,
    {
      where: { parent_id: user.id, deleted_at: null, status: 'active' },
      select: {
        id: true,
        display_name: true,
        date_of_birth: true,
        timezone: true,
        avatar_key: true,
        assigned_lessons: true,
        mentor: { select: { full_name: true } }
      },
      orderBy: [{ display_name: 'asc' }, { id: 'asc' }]
    },
    window
  )
  const inFamily = { child_id: { in: page.items.map((child) => child.id) }, level: ALL_LEVELS }
  const now = new Date()
  const [totals, recent] = await Promise.all([
    db.play_weeks.groupBy({
      by: ['child_id'],
      where: inFamily,
      _sum: { plays: true, stars: true }
    }),
    db.play_weeks.findMany({
      where: { ...inFamily, week: { gte: new Date(now - RECENT_MS) } },
      select: { child_id: true, week: true, plays: true, stars: true }
    })
  ])
  return {
    ...page,
    items: page.items.map(({ avatar_key: photo, assigned_lessons: lessons, ...child }) => ({
      id: child.id,
      display_name: child.display_name,
      date_of_birth: isoDate(child.date_of_birth),
      photo_url: photoUrl(photo),
      mentor_name: child.mentor?.full_name ?? null,
      lessons: lessons.length,
      ...playTotals(child, totals, recent, now)
    }))
  }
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
