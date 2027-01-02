import { Hono } from 'hono'
import { allow } from '../../../../middleware/rbac.js'
import { validate } from '../../../../middleware/validate.js'
import * as controller from '../controller/index.js'
import { pageOnly } from '../../../../../common-service/http/validation/index.js'

export const dashboardRoute = new Hono()
  .get('/', controller.get)
  .get('/badges', controller.badges)
  .get('/family', allow('parent'), validate({ query: pageOnly }), controller.family)
  .get('/follow-up', allow('admin', 'mentor'), validate({ query: pageOnly }), controller.followUp)
