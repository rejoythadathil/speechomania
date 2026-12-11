import { requestCtx } from '../../../../../common-service/http/utils/index.js'
import { endSession, sessionInfo } from '../../../../../common-service/session/service/index.js'
import * as service from '../service/index.js'

export const me = async (c) =>
  c.json({
    ...(await service.profile(c.get('user'))),
    session: sessionInfo(c.get('session').signedInAt, c.get('user').role)
  })

export const session = (c) => c.json(sessionInfo(c.get('session').signedInAt, c.get('user').role))

export async function logout(c) {
  const { uid, signedInAt } = c.get('session')
  await endSession(uid, signedInAt)
  return c.body(null, 204)
}

export const update = async (c) =>
  c.json(await service.updateProfile(c.get('user'), c.get('valid').body, requestCtx(c)))
