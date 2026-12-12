import { Hono } from 'hono'
import { allow } from '../../../../middleware/rbac.js'
import { validate } from '../../../../middleware/validate.js'
import * as controller from '../controller/index.js'
import { createBody, listQuery, reviewBody } from '../validation/index.js'
import { idParams } from '../../../../../common-service/http/validation/index.js'

export const changeRequestsRoute = new Hono()
  .use(allow('admin', 'mentor'))
  .get('/', validate({ query: listQuery }), controller.list)
  .post('/', allow('mentor'), validate({ body: createBody }), controller.create)
  .post(
    '/:id/review',
    allow('admin'),
    validate({ params: idParams, body: reviewBody }),
    controller.review
  )
