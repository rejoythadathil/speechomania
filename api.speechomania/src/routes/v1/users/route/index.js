import { Hono } from 'hono'
import { allow } from '../../../../middleware/rbac.js'
import { validate } from '../../../../middleware/validate.js'
import * as controller from '../controller/index.js'
import { createBody, declineBody, listQuery, updateBody } from '../validation/index.js'
import { idParams } from '../../../../../common-service/http/validation/index.js'

export const usersRoute = new Hono()
  .use(allow('admin'))
  .get('/', validate({ query: listQuery }), controller.list)
  .post('/', validate({ body: createBody }), controller.create)
  .patch('/:id', validate({ params: idParams, body: updateBody }), controller.update)
  .delete('/:id', validate({ params: idParams }), controller.remove)
  .post('/:id/erase', validate({ params: idParams }), controller.erase)
  .post(
    '/:id/deletion/decline',
    validate({ params: idParams, body: declineBody }),
    controller.decline
  )
