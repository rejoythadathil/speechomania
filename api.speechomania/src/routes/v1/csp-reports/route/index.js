import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { CSP_REPORT_MAX_BYTES } from '../constants/index.js'
import * as controller from '../controller/index.js'

export const cspReportsRoute = new Hono().post(
  '/',
  bodyLimit({ maxSize: CSP_REPORT_MAX_BYTES }),
  controller.report
)
