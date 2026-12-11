import { Hono } from 'hono'
import { requireAuth } from '../../middleware/auth.js'
import { publicLimit } from '../../middleware/rate-limit.js'
import { accountRoute } from './account/route/index.js'
import { assessmentsRoute } from './assessments/route/index.js'
import { auditRoute } from './audit/route/index.js'
import { authRoute } from './auth/route/index.js'
import { backupRoute } from './backup/route/index.js'
import { changeRequestsRoute } from './change-requests/route/index.js'
import { chartsRoute } from './charts/route/index.js'
import { childrenRoute } from './children/route/index.js'
import { cspReportsRoute } from './csp-reports/route/index.js'
import { dashboardRoute } from './dashboard/route/index.js'
import { exportsRoute } from './exports/route/index.js'
import { searchRoute } from './search/route/index.js'
import { signupRoute } from './signup/route/index.js'
import { showcaseRoute } from './showcase/route/index.js'
import { learningRoute } from './learning/route/index.js'
import { lessonsRoute } from './lessons/route/index.js'
import { remarksRoute } from './remarks/route/index.js'
import { reportsRoute } from './reports/route/index.js'
import { usersRoute } from './users/route/index.js'
import { verifyRoute } from './verify/route/index.js'

export const v1 = new Hono()
  .use('/signup/*', publicLimit)
  .use('/verify/*', publicLimit)
  .use('/csp-reports', publicLimit)
  .route('/csp-reports', cspReportsRoute)
  .route('/showcase', showcaseRoute)
  .route('/signup', signupRoute)
  .route('/verify', verifyRoute)
  .use(requireAuth)
  .route('/auth', authRoute)
  .route('/account', accountRoute)
  .route('/dashboard/charts', chartsRoute)
  .route('/dashboard', dashboardRoute)
  .route('/search', searchRoute)
  .route('/users', usersRoute)
  .route('/', remarksRoute)
  .route('/', assessmentsRoute)
  .route('/children', childrenRoute)
  .route('/lessons', lessonsRoute)
  .route('/learning', learningRoute)
  .route('/change-requests', changeRequestsRoute)
  .route('/audit', auditRoute)
  .route('/backup', backupRoute)
  .route('/exports', exportsRoute)
  .route('/reports', reportsRoute)
