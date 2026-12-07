import { Hono } from 'hono'
import { allow } from '../../../../middleware/rbac.js'
import { validate } from '../../../../middleware/validate.js'
import * as controller from '../controller/index.js'
import { chartParams } from '../validation/index.js'

export const chartsRoute = new Hono()
  .use(allow('admin', 'mentor'))
  .get('/', controller.list)
  .get('/:key', validate({ params: chartParams }), controller.get)
