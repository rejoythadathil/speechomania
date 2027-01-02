import { deletedMark } from '../../../../../common-service/soft-delete/utils/index.js'
import { audit } from '../../../../../common-service/audit/service/index.js'
import { db, serial } from '../../../../../common-service/db/service/index.js'
import { forbidden } from '../../../../../common-service/http/exception/index.js'
import { containsText, pageOf } from '../../../../../common-service/http/utils/index.js'
import { media, saveFile } from '../../../../../common-service/storage/service/index.js'
import { CONSENT_VERSION, PHOTO_TYPE, SELF_SIGNUP } from '../constants/index.js'
import {
  childNotFound,
  chooseActive,
  chooseParent,
  lessonsNotPublished,
  notAPhoto,
  photosUnavailable
} from '../exception/index.js'
import { assignedLessonView, childView, isJpeg, photoKey } from '../utils/index.js'
import { childScope } from '../../../../../common-service/scope/utils/index.js'

const fields = {
  id: true,
  display_name: true,
  date_of_birth: true,
  timezone: true,
  sensory_settings: true,
  assigned_lessons: true,
  assigned_assessments: true,
  consent_version: true,
  consent_at: true,
  status: true,
  metadata: true,
  created_at: true,
  updated_at: true,
  parent_id: true,
  mentor_id: true,
  pin_hash: true,
  avatar_key: true,
  parent: { select: { full_name: true, email: true } },
  mentor: { select: { full_name: true } }
}

export async function findScopedChild(tx, user, id) {
  const child = await tx.children.findFirst({
    where: { id, deleted_at: null, ...childScope(user) },
    select: fields
  })
  if (!child) throw childNotFound()
  return childView(child, user.role)
}

export async function listChildren(
  user,
  { status, mentor_id, parent_id, unassigned, q, ...window }
) {
  const page = await pageOf(
    db.children,
    {
      where: {
        deleted_at: null,
        AND: [
          childScope(user),
          status ? { status } : {},
          parent_id ? { parent_id } : {},
          mentor_id ? { mentor_id } : {},
          unassigned ? { mentor_id: null } : {},
          q ? { display_name: containsText(q) } : {}
        ]
      },
      select: fields,
      orderBy: [{ display_name: 'asc' }, { id: 'asc' }]
    },
    window
  )
  return { ...page, items: page.items.map((child) => childView(child, user.role)) }
}

export function getChild(user, id, ctx) {
  return db.$transaction(async (tx) => {
    const child = await findScopedChild(tx, user, id)
    const lessons = await tx.lessons.findMany({
      where: { status: 'published', slug: { in: child.assigned_lessons } },
      select: { id: true, slug: true, title: true, content: true }
    })
    await audit(tx, { actor: user, action: 'child.viewed', entityType: 'child', entityId: id, ctx })
    return { ...child, lessons: lessons.map(assignedLessonView) }
  })
}

async function requireRole(tx, id, role, label) {
  const found = await tx.users.count({
    where: { id, role, status: { not: 'disabled' }, deleted_at: null }
  })
  if (!found) throw chooseActive(label)
}

export async function everyLesson(tx) {
  const lessons = await tx.lessons.findMany({
    where: { status: 'published' },
    select: { slug: true },
    orderBy: { slug: 'asc' }
  })
  return lessons.map((lesson) => lesson.slug)
}

async function firstLessons(tx, parentId) {
  const selfSignedUp = await tx.users.count({
    where: { id: parentId, metadata: { path: ['source'], equals: SELF_SIGNUP.source } }
  })
  return selfSignedUp ? everyLesson(tx) : []
}

export function createChild(user, body, ctx) {
  const parentId = user.role === 'parent' ? user.id : body.parent_id
  if (!parentId) throw chooseParent()
  if (user.role === 'parent' && body.parent_id && body.parent_id !== user.id) throw forbidden()
  return serial(async (tx) => {
    await requireRole(tx, parentId, 'parent', 'parent')
    const lessons = await firstLessons(tx, parentId)
    const { id } = await tx.children.create({
      data: {
        parent_id: parentId,
        display_name: body.display_name,
        date_of_birth: body.date_of_birth ? new Date(body.date_of_birth) : null,
        timezone: body.timezone,
        sensory_settings: body.sensory_settings ?? {},
        consent_version: CONSENT_VERSION,
        assigned_lessons: lessons
      },
      select: { id: true }
    })
    await audit(tx, {
      actor: user,
      action: 'child.created',
      entityType: 'child',
      entityId: id,
      diff: { consent_version: CONSENT_VERSION, lessons: lessons.length },
      ctx
    })
    return findScopedChild(tx, user, id)
  })
}

export async function updateChild(user, id, body, ctx) {
  if (user.role !== 'admin' && body.status !== undefined) throw forbidden()
  if (user.role !== 'parent' && body.pin !== undefined) throw forbidden()
  const pinHash = body.pin ? await Bun.password.hash(body.pin) : null
  return serial(async (tx) => {
    const current = await findScopedChild(tx, user, id)
    await tx.children.update({
      where: { id },
      data: {
        display_name: body.display_name,
        date_of_birth:
          body.date_of_birth === undefined
            ? undefined
            : body.date_of_birth
              ? new Date(body.date_of_birth)
              : null,
        timezone: body.timezone,
        sensory_settings: { ...current.sensory_settings, ...body.sensory_settings },
        status: body.status,
        pin_hash: body.pin === undefined ? undefined : pinHash,
        updated_at: new Date()
      }
    })
    await audit(tx, {
      actor: user,
      action: 'child.updated',
      entityType: 'child',
      entityId: id,
      diff: { fields: Object.keys(body) },
      ctx
    })
    return findScopedChild(tx, user, id)
  })
}

export function assignMentor(user, id, mentorId, ctx) {
  return serial(async (tx) => {
    const current = await findScopedChild(tx, user, id)
    if (mentorId) await requireRole(tx, mentorId, 'mentor', 'mentor')
    await tx.children.update({
      where: { id },
      data: { mentor_id: mentorId, updated_at: new Date() }
    })
    await audit(tx, {
      actor: user,
      action: 'child.mentor_assigned',
      entityType: 'child',
      entityId: id,
      diff: { from: current.mentor_id, to: mentorId },
      ctx
    })
    return findScopedChild(tx, user, id)
  })
}

export function assignLessons(user, id, slugs, ctx) {
  return serial(async (tx) => {
    const current = await findScopedChild(tx, user, id)
    const found = await tx.lessons.findMany({
      where: { status: 'published', slug: { in: slugs } },
      select: { slug: true }
    })
    const published = new Set(found.map((row) => row.slug.toLowerCase()))
    const missing = slugs.filter((slug) => !published.has(slug.toLowerCase()))
    if (missing.length) throw lessonsNotPublished(missing)
    await tx.children.update({
      where: { id },
      data: { assigned_lessons: slugs, updated_at: new Date() }
    })
    await audit(tx, {
      actor: user,
      action: 'child.lessons_assigned',
      entityType: 'child',
      entityId: id,
      diff: { from: current.assigned_lessons, to: slugs },
      ctx
    })
    return findScopedChild(tx, user, id)
  })
}

export async function deleteChild(user, id, ctx) {
  await serial(async (tx) => {
    const current = await findScopedChild(tx, user, id)
    await tx.children.update({
      where: { id },
      data: {
        deleted_at: new Date(),
        status: 'archived',
        metadata: { ...current.metadata, deleted: deletedMark(user, { status: current.status }) },
        updated_at: new Date()
      }
    })
    await audit(tx, {
      actor: user,
      action: 'child.deleted',
      entityType: 'child',
      entityId: id,
      ctx
    })
  })
}

async function swapPhoto(user, id, key, ctx) {
  await serial(async (tx) => {
    await findScopedChild(tx, user, id)
    await tx.children.update({ where: { id }, data: { avatar_key: key, updated_at: new Date() } })
    await audit(tx, {
      actor: user,
      action: key ? 'child.photo_set' : 'child.photo_removed',
      entityType: 'child',
      entityId: id,
      ctx
    })
  })
  return db.$transaction((tx) => findScopedChild(tx, user, id))
}

export async function setPhoto(user, id, imageBase64, ctx) {
  await db.$transaction((tx) => findScopedChild(tx, user, id))
  const bytes = Buffer.from(imageBase64, 'base64')
  if (!isJpeg(bytes)) throw notAPhoto()
  if (!media) throw photosUnavailable()
  const key = photoKey(id, bytes)
  await saveFile(key, bytes, PHOTO_TYPE)
  return swapPhoto(user, id, key, ctx)
}

export const removePhoto = (user, id, ctx) => swapPhoto(user, id, null, ctx)
