import { CHILDREN_FOLDER } from '../../../../../common-service/storage/constants/index.js'
import { deleteFolder } from '../../../../../common-service/storage/service/index.js'
import { ERASED_EMAIL } from '../../../../../common-service/soft-delete/constants/index.js'
import { deletedMark } from '../../../../../common-service/soft-delete/utils/index.js'
import { audit } from '../../../../../common-service/audit/service/index.js'
import { db, serial } from '../../../../../common-service/db/service/index.js'
import {
  createAuthUser,
  deleteAuthUser,
  inviteLink,
  setAuthUserDisabled
} from '../../../../../common-service/firebase/service/index.js'
import { containsText, pageOf } from '../../../../../common-service/http/utils/index.js'
import { logger } from '../../../../../common-service/logger/service/index.js'
import {
  cannotDisableSelf,
  emailInBackup,
  emailTaken,
  cannotRemoveSelf,
  noDeletionRequest,
  parentHasChildren,
  userNotFound
} from '../exception/index.js'

import { DELETION_REQUEST } from '../../account/constants/index.js'
import { deletionOf, isPending, withDeletion } from '../../account/utils/index.js'

const fields = {
  id: true,
  email: true,
  full_name: true,
  phone: true,
  role: true,
  status: true,
  metadata: true,
  created_at: true,
  updated_at: true
}

export function listUsers({ role, status, q, deletion, ...window }) {
  return pageOf(
    db.users,
    {
      where: {
        deleted_at: null,
        role,
        status: status ? { in: status } : undefined,
        ...(deletion ? { metadata: { path: [DELETION_REQUEST, 'status'], equals: deletion } } : {}),
        ...(q ? { OR: [{ full_name: containsText(q) }, { email: containsText(q) }] } : {})
      },
      select: fields,
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }]
    },
    window
  )
}

export async function createUser(actor, body, ctx) {
  const taken = await db.users.findFirst({
    where: { email: body.email },
    select: { deleted_at: true }
  })
  if (taken) throw taken.deleted_at ? emailInBackup() : emailTaken()
  const firebaseUid = await createAuthUser({ email: body.email, fullName: body.full_name })
  const user = await db.$transaction(async (tx) => {
    const created = await tx.users.create({
      data: {
        firebase_uid: firebaseUid,
        email: body.email,
        full_name: body.full_name,
        phone: body.phone || null,
        role: body.role
      },
      select: fields
    })
    await audit(tx, {
      actor,
      action: 'user.created',
      entityType: 'user',
      entityId: created.id,
      diff: { role: created.role },
      ctx
    })
    return created
  })
  return { user, inviteLink: await inviteLink(body.email) }
}

export async function updateUser(actor, id, body, ctx) {
  if (actor.id === id && body.status === 'disabled') throw cannotDisableSelf()
  const { before, after } = await serial(async (tx) => {
    const current = await tx.users.findFirst({ where: { id, deleted_at: null } })
    if (!current) throw userNotFound()
    const updated = await tx.users.update({
      where: { id },
      data: {
        full_name: body.full_name,
        phone: body.phone === undefined ? undefined : body.phone || null,
        status: body.status,
        updated_at: new Date()
      },
      select: fields
    })
    await audit(tx, {
      actor,
      action: 'user.updated',
      entityType: 'user',
      entityId: id,
      diff: {
        status: [current.status, updated.status],
        full_name_changed: current.full_name !== updated.full_name
      },
      ctx
    })
    return { before: current, after: updated }
  })
  if (before.firebase_uid && body.status)
    await setAuthUserDisabled(before.firebase_uid, body.status === 'disabled')
  return after
}

export async function deleteUser(actor, id, ctx) {
  if (actor.id === id) throw cannotRemoveSelf()
  const firebaseUid = await serial(async (tx) => {
    const current = await tx.users.findFirst({ where: { id, deleted_at: null } })
    if (!current) throw userNotFound()
    if (
      current.role === 'parent' &&
      (await tx.children.count({ where: { parent_id: id, deleted_at: null } }))
    )
      throw parentHasChildren()
    const unassigned =
      current.role === 'mentor'
        ? await tx.children.findMany({ where: { mentor_id: id }, select: { id: true } })
        : []
    if (unassigned.length)
      await tx.children.updateMany({
        where: { mentor_id: id },
        data: { mentor_id: null, updated_at: new Date() }
      })
    await tx.users.update({
      where: { id },
      data: {
        deleted_at: new Date(),
        status: 'disabled',
        metadata: {
          ...current.metadata,
          deleted: deletedMark(actor, {
            status: current.status,
            unassigned_children: unassigned.map((row) => row.id)
          })
        },
        updated_at: new Date()
      }
    })
    await audit(tx, {
      actor,
      action: 'user.deleted',
      entityType: 'user',
      entityId: id,
      diff: { role: current.role, unassigned_children: unassigned.map((row) => row.id) },
      ctx
    })
    return current.firebase_uid
  })
  if (firebaseUid) await setAuthUserDisabled(firebaseUid, true)
}

async function requestingParent(tx, id) {
  const current = await tx.users.findFirst({ where: { id, role: 'parent', deleted_at: null } })
  if (!current) throw userNotFound()
  if (!isPending(current.metadata)) throw noDeletionRequest()
  return current
}

export async function eraseParent(actor, id, ctx) {
  const { firebaseUid, childIds } = await serial(async (tx) => {
    const current = await requestingParent(tx, id)
    const kids = await tx.children.findMany({
      where: { parent_id: id },
      select: { id: true }
    })
    const childIds = kids.map((row) => row.id)
    const scope = { child_id: { in: childIds } }
    const attempts = await tx.attempts.deleteMany({ where: scope })
    const remarks = await tx.remarks.deleteMany({ where: scope })
    await tx.children.deleteMany({ where: { parent_id: id } })
    await tx.users.update({
      where: { id },
      data: {
        firebase_uid: null,
        email: `erased-${id}${ERASED_EMAIL}`,
        full_name: 'Erased account',
        phone: null,
        status: 'disabled',
        metadata: { erased_at: new Date().toISOString() },
        deleted_at: new Date(),
        updated_at: new Date()
      }
    })
    await audit(tx, {
      actor,
      action: 'user.erased',
      entityType: 'user',
      entityId: id,
      diff: { children: childIds.length, attempts: attempts.count, remarks: remarks.count },
      ctx
    })
    return { firebaseUid: current.firebase_uid, childIds }
  })
  for (const childId of childIds)
    await deleteFolder(`${CHILDREN_FOLDER}/${childId}/`).catch((error) =>
      logger.error({ err: error, childId }, 'photos of an erased child could not be deleted')
    )
  if (firebaseUid) await deleteAuthUser(firebaseUid)
}

export async function declineDeletion(actor, id, { note }, ctx) {
  return serial(async (tx) => {
    const current = await requestingParent(tx, id)
    const request = {
      ...deletionOf(current.metadata),
      status: 'declined',
      declined_at: new Date().toISOString(),
      note
    }
    const updated = await tx.users.update({
      where: { id },
      data: { metadata: withDeletion(current.metadata, request), updated_at: new Date() },
      select: fields
    })
    await audit(tx, {
      actor,
      action: 'user.deletion_declined',
      entityType: 'user',
      entityId: id,
      ctx
    })
    return updated
  })
}
