import { Hono } from 'hono'
import { allow } from '../../../../middleware/rbac.js'
import { validate } from '../../../../middleware/validate.js'
import * as controller from '../controller/index.js'
import { checkBody, createBody, listQuery, updateBody } from '../validation/index.js'
import { idParams, pageOnly } from '../../../../../common-service/http/validation/index.js'

export const lessonsRoute = new Hono()
  .get('/', validate({ query: listQuery }), controller.list)
  .post('/', allow('admin'), validate({ body: createBody }), controller.create)
  .get('/:id', validate({ params: idParams }), controller.get)
  .get(
    '/:id/versions',
    allow('admin'),
    validate({ params: idParams, query: pageOnly }),
    controller.versions
  )
  .patch(
    '/:id',
    allow('admin'),
    validate({ params: idParams, body: updateBody }),
    controller.update
  )
  .patch(
    '/:id/check',
    allow('admin'),
    validate({ params: idParams, body: checkBody }),
    controller.check
  )
  .post('/:id/publish', allow('admin'), validate({ params: idParams }), controller.publish)
  .post('/:id/voice', allow('admin'), validate({ params: idParams }), controller.voice)
  .post('/:id/draft', allow('admin'), validate({ params: idParams }), controller.draft)
  .delete('/:id', allow('admin'), validate({ params: idParams }), controller.remove)
