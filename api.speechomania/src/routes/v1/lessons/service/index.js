import { SOFT_DELETED } from '../../../../../common-service/soft-delete/constants/index.js'
import { deletedMark } from '../../../../../common-service/soft-delete/utils/index.js'
import { audit } from '../../../../../common-service/audit/service/index.js'
import { db, serial } from '../../../../../common-service/db/service/index.js'
import {
  audioKey,
  signAudio,
  speechFor,
  voiceReady
} from '../../../../../common-service/voice/service/index.js'
import { lessonLines } from '../../../../../common-service/voice/utils/index.js'
import { logger } from '../../../../../common-service/logger/service/index.js'
import { media, saveFile } from '../../../../../common-service/storage/service/index.js'
import { LESSONS_FOLDER } from '../../../../../common-service/storage/constants/index.js'
import { containsText, pageOf } from '../../../../../common-service/http/utils/index.js'
import {
  alreadyDraft,
  cannotRemove,
  draftExists,
  lessonNotFound,
  noSteps,
  onlyCurrentChecks,
  tooFewActivities,
  onlyDraftsEditable,
  onlyDraftsPublishable,
  slugTaken,
  staleDraft,
  voiceUnavailable
} from '../exception/index.js'
import { MIN_ACTIVITIES } from '../constants/index.js'
import { assignedSlugs, catalogOf, lessonView, versionSummary } from '../utils/index.js'
import {
  perPlay,
  playerOf,
  stepCount
} from '../../../../../common-service/lesson-play/utils/index.js'

const fields = {
  id: true,
  slug: true,
  version: true,
  title: true,
  content: true,
  status: true,
  metadata: true,
  created_at: true,
  published_at: true,
  creator: { select: { full_name: true } },
  publisher: { select: { full_name: true } }
}

async function visible(tx, user) {
  if (user.role === 'admin') return { status: { not: SOFT_DELETED } }
  if (user.role === 'mentor') return { status: 'published' }
  const children = await tx.children.findMany({
    where: { parent_id: user.id, deleted_at: null },
    select: { assigned_lessons: true }
  })
  return { status: 'published', slug: { in: assignedSlugs(children) } }
}

export async function findLesson(tx, user, id) {
  const lesson = await tx.lessons.findFirst({
    where: { id, ...(await visible(tx, user)) },
    select: fields
  })
  if (!lesson) throw lessonNotFound()
  signAudio(lesson.content)
  return lessonView(lesson)
}

async function currentOnly(tx) {
  const published = await tx.lessons.findMany({
    where: { status: 'published' },
    select: { slug: true }
  })
  return {
    OR: [
      { status: { in: ['published', 'archived'] } },
      { status: 'draft', slug: { notIn: published.map((row) => row.slug) } }
    ]
  }
}

export async function listLessons(user, { status, level, q, ...window }) {
  const page = await pageOf(
    db.lessons,
    {
      where: {
        AND: [
          await visible(db, user),
          status ? { status } : await currentOnly(db),
          q ? { OR: [{ title: containsText(q) }, { slug: containsText(q) }] } : {},
          level ? { content: { path: ['level'], equals: level } } : {}
        ]
      },
      select: {
        id: true,
        slug: true,
        version: true,
        title: true,
        status: true,
        created_at: true,
        published_at: true,
        content: true
      },
      orderBy: [{ slug: 'asc' }, { version: 'desc' }]
    },
    window
  )
  const counts = await db.lessons.groupBy({
    by: ['slug', 'status'],
    where: {
      slug: { in: page.items.map((lesson) => lesson.slug) },
      status: { not: SOFT_DELETED }
    },
    _count: { _all: true }
  })
  return {
    ...page,
    items: page.items.map(({ content, ...lesson }) => ({
      ...lesson,
      player: playerOf(content),
      level: content?.level ?? null,
      tag: content?.tag ?? null,
      step_count: stepCount(content),
      per_play: perPlay(content),
      ...versionSummary(counts, lesson.slug)
    }))
  }
}

export async function listVersions(user, id, window) {
  const lesson = await findLesson(db, user, id)
  return pageOf(
    db.lessons,
    {
      where: { slug: lesson.slug, status: { not: SOFT_DELETED } },
      select: {
        id: true,
        version: true,
        status: true,
        title: true,
        created_at: true,
        published_at: true
      },
      orderBy: { version: 'desc' }
    },
    window
  )
}

export function createLesson(user, body, ctx) {
  return db.$transaction(async (tx) => {
    if (await tx.lessons.count({ where: { slug: body.slug, status: { not: SOFT_DELETED } } }))
      throw slugTaken()
    const { _max } = await tx.lessons.aggregate({
      where: { slug: body.slug },
      _max: { version: true }
    })
    const { id } = await tx.lessons.create({
      data: {
        slug: body.slug,
        version: (_max.version ?? 0) + 1,
        title: body.title,
        content: body.content,
        created_by: user.id
      },
      select: { id: true }
    })
    await audit(tx, {
      actor: user,
      action: 'lesson.created',
      entityType: 'lesson',
      entityId: id,
      diff: { slug: body.slug },
      ctx
    })
    return findLesson(tx, user, id)
  })
}

async function findRaw(tx, id) {
  const lesson = await tx.lessons.findUnique({ where: { id } })
  if (!lesson || lesson.status === SOFT_DELETED) throw lessonNotFound()
  return lesson
}

export function updateLesson(user, id, body, ctx) {
  return serial(async (tx) => {
    const current = await findRaw(tx, id)
    if (current.status !== 'draft') throw onlyDraftsEditable()
    const title = body.title ?? current.title
    const content = body.content ?? current.content
    if (title === current.title && Bun.deepEquals(content, current.content))
      return findLesson(tx, user, id)
    await tx.lessons.update({ where: { id }, data: { title, content } })
    await audit(tx, {
      actor: user,
      action: 'lesson.updated',
      entityType: 'lesson',
      entityId: id,
      diff: { fields: Object.keys(body) },
      ctx
    })
    return findLesson(tx, user, id)
  })
}

export async function voiceLesson(user, id, ctx) {
  if (!voiceReady) throw voiceUnavailable()
  const current = await findRaw(db, id)
  if (current.status !== 'draft') throw onlyDraftsEditable()
  const recorded = new Map()
  let generated = 0
  for (const line of lessonLines(current.content)) {
    const style = current.content.voice
    if (line.audio?.key === audioKey(line.text, style) || recorded.has(line.text)) continue
    const { generated: fresh, ...audio } = await speechFor(line.text, style)
    recorded.set(line.text, audio)
    if (fresh) generated += 1
  }
  return serial(async (tx) => {
    const draft = await findRaw(tx, id)
    if (draft.status !== 'draft') throw onlyDraftsEditable()
    const content = structuredClone(draft.content)
    for (const line of lessonLines(content)) {
      if (recorded.has(line.text)) line.audio = recorded.get(line.text)
    }
    await tx.lessons.update({ where: { id }, data: { content } })
    await audit(tx, {
      actor: user,
      action: 'lesson.audio_generated',
      entityType: 'lesson',
      entityId: id,
      diff: { lines: recorded.size, generated },
      ctx
    })
    return {
      ...(await findLesson(tx, user, id)),
      voiced: { lines: recorded.size, generated }
    }
  })
}

export async function editedInAdmin(slug) {
  const versions = await db.lessons.findMany({ where: { slug }, select: { id: true } })
  const edits = await db.audit_logs.count({
    where: {
      entity_type: 'lesson',
      action: 'lesson.updated',
      entity_id: { in: versions.map((row) => row.id) }
    }
  })
  return edits > 0
}

async function writeCatalog(lesson) {
  if (!media) return false
  try {
    const catalog = catalogOf(lesson, lessonLines(lesson.content ?? {}))
    await saveFile(
      `${LESSONS_FOLDER}/${lesson.slug}.json`,
      JSON.stringify(catalog, null, 2),
      'application/json'
    )
    return true
  } catch (error) {
    logger.warn({ err: error, slug: lesson.slug }, 'lesson catalog not written')
    return false
  }
}

export async function writeCatalogs() {
  const lessons = await db.lessons.findMany({ where: { status: 'published' } })
  let written = 0
  for (const lesson of lessons) if (await writeCatalog(lesson)) written += 1
  return { written, failed: lessons.length - written }
}

export async function publishLesson(user, id, ctx) {
  const lesson = await serial(async (tx) => {
    const current = await findRaw(tx, id)
    if (current.status !== 'draft') throw onlyDraftsPublishable()
    const steps = stepCount(current.content)
    if (!steps) throw noSteps()
    if (perPlay(current.content) < MIN_ACTIVITIES)
      throw tooFewActivities(perPlay(current.content), MIN_ACTIVITIES)
    const newer = await tx.lessons.count({
      where: { slug: current.slug, version: { gt: current.version }, status: { not: SOFT_DELETED } }
    })
    if (newer) throw staleDraft()
    await tx.lessons.updateMany({
      where: { slug: current.slug, status: { in: ['published', 'archived'] } },
      data: { status: 'superseded' }
    })
    await tx.lessons.update({
      where: { id },
      data: { status: 'published', published_by: user.id, published_at: new Date() }
    })
    await audit(tx, {
      actor: user,
      action: 'lesson.published',
      entityType: 'lesson',
      entityId: id,
      diff: { slug: current.slug, version: current.version },
      ctx
    })
    return findLesson(tx, user, id)
  })
  await writeCatalog(lesson)
  return lesson
}

export function setCheck(user, id, { enabled, questions }, ctx) {
  return serial(async (tx) => {
    const current = await findRaw(tx, id)
    if (!['draft', 'published'].includes(current.status)) throw onlyCurrentChecks()
    const check = { enabled, questions }
    await tx.lessons.update({ where: { id }, data: { metadata: { ...current.metadata, check } } })
    const draft =
      current.status === 'published' &&
      (await tx.lessons.findFirst({ where: { slug: current.slug, status: 'draft' } }))
    if (draft)
      await tx.lessons.update({
        where: { id: draft.id },
        data: { metadata: { ...draft.metadata, check } }
      })
    await audit(tx, {
      actor: user,
      action: 'lesson.check_changed',
      entityType: 'lesson',
      entityId: id,
      diff: { enabled, questions },
      ctx
    })
    return findLesson(tx, user, id)
  })
}

export async function createDraftFrom(tx, user, source, ctx) {
  const draft = await tx.lessons.findFirst({
    where: { slug: source.slug, status: 'draft' },
    select: { id: true }
  })
  if (draft) return { id: draft.id, created: false }
  const { _max } = await tx.lessons.aggregate({
    where: { slug: source.slug },
    _max: { version: true }
  })
  const { id } = await tx.lessons.create({
    data: {
      slug: source.slug,
      version: _max.version + 1,
      title: source.title,
      content: source.content,
      metadata: source.metadata ?? {},
      created_by: user.id
    },
    select: { id: true }
  })
  await audit(tx, {
    actor: user,
    action: 'lesson.version_created',
    entityType: 'lesson',
    entityId: id,
    diff: { from: source.id },
    ctx
  })
  return { id, created: true }
}

export function newVersion(user, id, ctx) {
  return serial(async (tx) => {
    const source = await findRaw(tx, id)
    if (source.status === 'draft') throw alreadyDraft()
    const { id: draftId, created } = await createDraftFrom(tx, user, source, ctx)
    if (!created) throw draftExists()
    return findLesson(tx, user, draftId)
  })
}

export async function removeLesson(user, id, ctx) {
  await serial(async (tx) => {
    const current = await findRaw(tx, id)
    if (current.status === 'draft') {
      await tx.lessons.update({
        where: { id },
        data: {
          status: SOFT_DELETED,
          metadata: { ...current.metadata, deleted: deletedMark(user, { status: 'draft' }) }
        }
      })
    } else if (current.status === 'published') {
      await tx.lessons.update({ where: { id }, data: { status: 'archived' } })
    } else {
      throw cannotRemove()
    }
    await audit(tx, {
      actor: user,
      action: current.status === 'draft' ? 'lesson.draft_deleted' : 'lesson.archived',
      entityType: 'lesson',
      entityId: id,
      diff: { slug: current.slug, version: current.version },
      ctx
    })
  })
}

export async function getLesson(user, id) {
  const lesson = await findLesson(db, user, id)
  const after = lesson.content.after
    ? await db.lessons.findFirst({
        where: { slug: lesson.content.after, ...(await visible(db, user)) },
        select: { title: true },
        orderBy: { version: 'desc' }
      })
    : null
  return { ...lesson, after_title: after?.title ?? null }
}
