import { audit } from '../../../../../common-service/audit/service/index.js'
import { requestScope } from '../../../../../common-service/scope/utils/index.js'
import { db, serial } from '../../../../../common-service/db/service/index.js'
import { pageOf } from '../../../../../common-service/http/utils/index.js'
import { createDraftFrom, findLesson } from '../../lessons/service/index.js'
import { alreadyReviewed, noPublishedVersion, requestNotFound } from '../exception/index.js'

const fields = {
  id: true,
  reason: true,
  proposed_change: true,
  status: true,
  review_note: true,
  reviewed_at: true,
  created_at: true,
  metadata: true,
  lesson_id: true,
  requested_by: true,
  lesson: { select: { slug: true, title: true, version: true } },
  author: { select: { full_name: true } },
  reviewer: { select: { full_name: true } }
}

function requestView({ lesson, author, reviewer, ...request }) {
  return {
    ...request,
    lesson_slug: lesson.slug,
    lesson_title: lesson.title,
    lesson_version: lesson.version,
    requested_by_name: author.full_name,
    reviewed_by_name: reviewer?.full_name ?? null
  }
}

export async function listRequests(user, { status, ...window }) {
  const page = await pageOf(
    db.change_requests,
    {
      where: { ...requestScope(user), status },
      select: fields,
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }]
    },
    window
  )
  const current = await db.lessons.findMany({
    where: { status: 'published', slug: { in: page.items.map((request) => request.lesson.slug) } },
    select: { id: true, slug: true }
  })
  const currentId = new Map(current.map((lesson) => [lesson.slug, lesson.id]))
  return {
    ...page,
    items: page.items.map((request) => ({
      ...requestView(request),
      current_lesson_id: currentId.get(request.lesson.slug) ?? null
    }))
  }
}

async function getRequest(id) {
  return requestView(await db.change_requests.findUnique({ where: { id }, select: fields }))
}

export async function createRequest(user, body, ctx) {
  const id = await db.$transaction(async (tx) => {
    const lesson = await findLesson(tx, { role: 'mentor' }, body.lesson_id)
    const { id } = await tx.change_requests.create({
      data: {
        lesson_id: lesson.id,
        requested_by: user.id,
        reason: body.reason,
        proposed_change: body.proposed_change
      },
      select: { id: true }
    })
    await audit(tx, {
      actor: user,
      action: 'change_request.created',
      entityType: 'change_request',
      entityId: id,
      diff: { lesson_id: lesson.id },
      ctx
    })
    return id
  })
  return getRequest(id)
}

export async function reviewRequest(user, id, { decision, review_note }, ctx) {
  await serial(async (tx) => {
    const current = await tx.change_requests.findUnique({
      where: { id },
      include: { lesson: { select: { slug: true } } }
    })
    if (!current) throw requestNotFound()
    if (current.status !== 'pending') throw alreadyReviewed()
    let draft = null
    if (decision === 'approve') {
      const source = await tx.lessons.findFirst({
        where: { slug: current.lesson.slug, status: { in: ['published', 'draft'] } },
        orderBy: { version: 'desc' }
      })
      if (!source) throw noPublishedVersion()
      draft =
        source.status === 'draft' ? { id: source.id } : await createDraftFrom(tx, user, source, ctx)
    }
    await tx.change_requests.update({
      where: { id },
      data: {
        status: decision === 'approve' ? 'approved' : 'rejected',
        reviewed_by: user.id,
        review_note: review_note || null,
        reviewed_at: new Date(),
        metadata: { ...current.metadata, ...(draft ? { draft_lesson_id: draft.id } : {}) }
      }
    })
    await audit(tx, {
      actor: user,
      action: `change_request.${decision === 'approve' ? 'approved' : 'rejected'}`,
      entityType: 'change_request',
      entityId: id,
      diff: { draft_lesson_id: draft?.id ?? null },
      ctx
    })
  })
  return getRequest(id)
}
