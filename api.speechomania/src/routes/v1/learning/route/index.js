import { Hono } from 'hono'
import { allow } from '../../../../middleware/rbac.js'
import { validate } from '../../../../middleware/validate.js'
import * as controller from '../controller/index.js'
import {
  assessmentParams,
  exitBody,
  gamesQuery,
  lessonParams,
  progressBody,
  startBody
} from '../validation/index.js'
import { idParams, pageOnly } from '../../../../../common-service/http/validation/index.js'

export const learningRoute = new Hono()
  .use(allow('parent'))
  .get('/children/:id', validate({ params: idParams }), controller.child)
  .get('/children/:id/lessons', validate({ params: idParams, query: gamesQuery }), controller.shelf)
  .get('/children/:id/lessons/:lessonId', validate({ params: lessonParams }), controller.lesson)
  .get(
    '/children/:id/assessments',
    validate({ params: idParams, query: pageOnly }),
    controller.assessments
  )
  .get(
    '/children/:id/assessments/:assessmentId',
    validate({ params: assessmentParams }),
    controller.assessment
  )
  .post('/children/:id/attempts', validate({ params: idParams, body: startBody }), controller.start)
  .post('/children/:id/exit', validate({ params: idParams, body: exitBody }), controller.exit)
  .patch('/attempts/:id', validate({ params: idParams, body: progressBody }), controller.progress)
