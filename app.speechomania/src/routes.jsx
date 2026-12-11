import { Suspense, lazy } from 'react'
import { Navigate, Outlet, createBrowserRouter, useLocation } from 'react-router'
import { DataState } from '@/components/shared/data-state.jsx'
import { homeFor, useAuth } from '@/hooks/use-auth.jsx'
import { NotFoundView } from '@/views/shared/not-found.jsx'
import { RouteErrorView } from '@/views/shared/route-error.jsx'
import { LearningErrorView } from '@/layout/learning-layout/learning-error.jsx'

const LandingView = lazy(async () => ({
  default: (await import('@/views/public/landing.jsx')).LandingView
}))

const page = (load, name) => async () => ({ Component: (await load())[name] })

function Loading() {
  return (
    <div
      className="flex min-h-dvh items-center justify-center text-body-regular text-text-secondary"
      aria-busy="true"
    >
      Loading…
    </div>
  )
}

function Offline() {
  const { error, retry } = useAuth()
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <DataState error={{ message: error }} onRetry={retry} />
    </div>
  )
}

function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <Loading />
  if (status === 'offline') return <Offline />
  if (status === 'new') return <Navigate to="/welcome" replace />
  if (status !== 'signed-in') return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}

function Front() {
  const auth = useAuth()
  if (auth.status === 'loading') return <Loading />
  if (auth.status === 'offline') return <Offline />
  if (auth.status === 'signed-in' || auth.status === 'new')
    return <Navigate to={homeFor(auth)} replace />
  return (
    <Suspense fallback={<Loading />}>
      <LandingView />
    </Suspense>
  )
}

function RequireRole({ roles }) {
  const { user } = useAuth()
  if (!roles.includes(user.role)) return <NotFoundView />
  return <Outlet />
}

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorView />,
    hydrateFallbackElement: <Loading />,
    children: [
      { path: '/', element: <Front /> },
      { path: '/try', lazy: page(() => import('@/views/public/try.jsx'), 'TryView') },
      { path: '/start', lazy: page(() => import('@/views/public/start.jsx'), 'StartView') },
      { path: '/login', lazy: page(() => import('@/views/auth/login.jsx'), 'LoginView') },
      { path: '/welcome', lazy: page(() => import('@/views/public/welcome.jsx'), 'WelcomeView') },
      { path: '/privacy', lazy: page(() => import('@/views/public/legal.jsx'), 'PrivacyView') },
      { path: '/terms', lazy: page(() => import('@/views/public/legal.jsx'), 'TermsView') },
      { path: '/verify', lazy: page(() => import('@/views/public/verify.jsx'), 'VerifyView') },
      {
        path: '/verify/:code',
        lazy: page(() => import('@/views/public/verify.jsx'), 'VerifyView')
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <RequireRole roles={['parent']} />,
            children: [
              {
                path: 'learn',
                lazy: page(() => import('@/views/child/learn-start.jsx'), 'LearnStartView')
              },
              {
                path: 'learn/:childId',
                lazy: page(
                  () => import('@/layout/learning-layout/learning-layout.jsx'),
                  'LearningLayout'
                ),
                children: [
                  {
                    errorElement: <LearningErrorView />,
                    children: [
                      {
                        index: true,
                        lazy: page(() => import('@/views/child/learn-home.jsx'), 'LearnHomeView')
                      },
                      {
                        path: 'lessons/:lessonId',
                        lazy: page(
                          () => import('@/views/child/lesson-player.jsx'),
                          'LessonPlayerView'
                        )
                      },
                      {
                        path: 'assessments/:assessmentId',
                        lazy: page(
                          () => import('@/views/child/assessment-player.jsx'),
                          'AssessmentPlayerView'
                        )
                      }
                    ]
                  }
                ]
              }
            ]
          },
          {
            lazy: page(() => import('@/layout/work-layout/work-layout.jsx'), 'WorkLayout'),
            children: [
              {
                errorElement: <RouteErrorView />,
                children: [
                  {
                    path: 'dashboard',
                    lazy: page(() => import('@/views/shared/dashboard.jsx'), 'DashboardView')
                  },
                  {
                    path: 'children',
                    lazy: page(() => import('@/views/shared/children.jsx'), 'ChildrenView')
                  },
                  {
                    path: 'children/:id',
                    lazy: page(() => import('@/views/shared/child-detail.jsx'), 'ChildDetailView')
                  },
                  {
                    path: 'lessons/:id',
                    lazy: page(() => import('@/views/shared/lesson-detail.jsx'), 'LessonDetailView')
                  },
                  {
                    element: <RequireRole roles={['parent']} />,
                    children: [
                      {
                        path: 'account',
                        lazy: page(() => import('@/views/shared/account.jsx'), 'AccountView')
                      }
                    ]
                  },
                  {
                    element: <RequireRole roles={['admin', 'mentor']} />,
                    children: [
                      {
                        path: 'lessons',
                        lazy: page(() => import('@/views/shared/lessons.jsx'), 'LessonsView')
                      },
                      {
                        path: 'assessments',
                        lazy: page(
                          () => import('@/views/shared/assessments.jsx'),
                          'AssessmentsView'
                        )
                      },
                      {
                        path: 'assessments/:id',
                        lazy: page(
                          () => import('@/views/shared/assessment-detail.jsx'),
                          'AssessmentDetailView'
                        )
                      },
                      {
                        path: 'change-requests',
                        lazy: page(
                          () => import('@/views/shared/change-requests.jsx'),
                          'ChangeRequestsView'
                        )
                      },
                      {
                        path: 'settings',
                        lazy: page(() => import('@/views/shared/settings.jsx'), 'SettingsView')
                      }
                    ]
                  },
                  {
                    element: <RequireRole roles={['admin']} />,
                    children: [
                      {
                        path: 'people/:role',
                        lazy: page(() => import('@/views/admin/people.jsx'), 'PeopleView')
                      },
                      {
                        path: 'audit',
                        lazy: page(() => import('@/views/admin/audit.jsx'), 'AuditView')
                      },
                      {
                        path: 'backup',
                        lazy: page(() => import('@/views/admin/backup.jsx'), 'BackupView')
                      }
                    ]
                  },
                  { path: '*', element: <NotFoundView /> }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
])
