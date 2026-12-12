import { Hono } from 'hono'
import { allow } from '../../../../middleware/rbac.js'
import { validate } from '../../../../middleware/validate.js'
import * as controller from '../controller/index.js'
import { childParams, createBody, updateBody } from '../validation/index.js'
import { idParams, pageOnly } from '../../../../../common-service/http/validation/index.js'

export const remarksRoute = new Hono()
  .get(
    '/children/:childId/remarks',
    validate({ params: childParams, query: pageOnly }),
    controller.list
  )
  .post(
    '/children/:childId/remarks',
    allow('admin', 'mentor'),
    validate({ params: childParams, body: createBody }),
    controller.create
  )
  .patch(
    '/remarks/:id',
    allow('admin', 'mentor'),
    validate({ params: idParams, body: updateBody }),
    controller.update
  )
  .delete(
    '/remarks/:id',
    allow('admin', 'mentor'),
    validate({ params: idParams }),
    controller.remove
  )
