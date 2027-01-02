import { audit } from '../../../../../common-service/audit/service/index.js'
import { serial } from '../../../../../common-service/db/service/index.js'
import { CONSENT_VERSION, SELF_SIGNUP } from '../../children/constants/index.js'
import { everyLesson } from '../../children/service/index.js'
import { emailTaken } from '../exception/index.js'

const SENSORY = { motion: 'reduced', sound: 'normal', colour: 'low' }

export function createFamily(google, body, ctx) {
  return serial(async (tx) => {
    if (await tx.users.findFirst({ where: { email: google.email }, select: { id: true } })) {
      throw emailTaken()
    }
    const parent = await tx.users.create({
      data: {
        firebase_uid: google.uid,
        email: google.email,
        full_name: google.name?.trim() || google.email.split('@')[0],
        role: 'parent',
        status: 'active',
        metadata: SELF_SIGNUP
      },
      select: { id: true, role: true }
    })
    const lessons = await everyLesson(tx)
    const child = await tx.children.create({
      data: {
        parent_id: parent.id,
        display_name: body.child_name,
        sensory_settings: SENSORY,
        consent_version: CONSENT_VERSION,
        assigned_lessons: lessons,
        metadata: SELF_SIGNUP
      },
      select: { id: true, display_name: true }
    })
    await audit(tx, {
      actor: parent,
      action: 'user.signed_up',
      entityType: 'user',
      entityId: parent.id,
      diff: { role: 'parent', provider: 'google.com' },
      ctx
    })
    await audit(tx, {
      actor: parent,
      action: 'child.created',
      entityType: 'child',
      entityId: child.id,
      diff: { consent_version: CONSENT_VERSION, lessons: lessons.length },
      ctx
    })
    return { child }
  })
}
