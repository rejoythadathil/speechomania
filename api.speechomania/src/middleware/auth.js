import { audit } from '../../common-service/audit/service/index.js'
import { db } from '../../common-service/db/service/index.js'
import { USER_DISABLED } from '../../common-service/firebase/constants/index.js'
import { authUnavailable } from '../../common-service/firebase/exception/index.js'
import { verifyToken } from '../../common-service/firebase/service/index.js'
import { isTokenProblem } from '../../common-service/firebase/utils/index.js'
import {
  accountInactive,
  accountUnknown,
  forbidden,
  sessionExpired,
  signInRequired
} from '../../common-service/http/exception/index.js'
import { requestCtx } from '../../common-service/http/utils/index.js'
import { roleExpired, touchSession } from '../../common-service/session/service/index.js'

const inactive = () =>
  Object.assign(accountInactive(), { details: [{ field: 'account', message: 'inactive' }] })

async function decodedToken(c, checkRevoked = false) {
  const [scheme, token] = (c.req.header('authorization') ?? '').split(' ')
  if (scheme !== 'Bearer' || !token) throw signInRequired()
  try {
    return await verifyToken(token, checkRevoked)
  } catch (error) {
    if (error.code === USER_DISABLED) throw inactive()
    if (isTokenProblem(error)) throw sessionExpired()
    throw authUnavailable()
  }
}

export async function requireAuth(c, next) {
  const decoded = await decodedToken(c)
  const signedInAt = decoded.auth_time * 1000
  if (!(await touchSession(decoded.uid, signedInAt))) throw sessionExpired()
  const user = await db.users.findFirst({
    where: { firebase_uid: decoded.uid, deleted_at: null },
    select: { id: true, email: true, full_name: true, role: true, status: true }
  })
  if (!user) throw accountUnknown()
  if (user.status === 'disabled') throw inactive()
  if (roleExpired(user.role, signedInAt)) throw sessionExpired()
  if (user.status === 'invited') {
    await db.$transaction(async (tx) => {
      const { count } = await tx.users.updateMany({
        where: { id: user.id, status: 'invited' },
        data: { status: 'active', updated_at: new Date() }
      })
      if (count)
        await audit(tx, {
          actor: user,
          action: 'user.activated',
          entityType: 'user',
          entityId: user.id,
          ctx: requestCtx(c)
        })
    })
    user.status = 'active'
  }
  c.set('user', user)
  c.set('session', { uid: decoded.uid, signedInAt })
  await next()
}

export async function requireNewGoogle(c, next) {
  const decoded = await decodedToken(c, true)
  if (decoded.firebase?.sign_in_provider !== 'google.com' || !decoded.email_verified) {
    throw accountUnknown()
  }
  if (!(await touchSession(decoded.uid, decoded.auth_time * 1000, Date.now(), true))) {
    throw sessionExpired()
  }
  const member = await db.users.findFirst({
    where: { firebase_uid: decoded.uid },
    select: { id: true }
  })
  if (member) throw forbidden()
  c.set('google', { uid: decoded.uid, email: decoded.email, name: decoded.name ?? null })
  await next()
}
