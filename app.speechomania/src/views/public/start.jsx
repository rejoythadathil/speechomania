import { Link, Navigate } from 'react-router'
import { homeFor, useAuth } from '@/hooks/use-auth.jsx'
import { cx } from '@/utils/cx'
import googleLogo from '@/assets/brands/google.svg'
import firstWord from '@/assets/people/first-word.webp'
import { PicturePanel } from '../auth/picture-panel.jsx'
import { useSignIn } from '../auth/use-sign-in.js'
import base from './landing.module.css'
import { PublicHeader } from './public-header.jsx'
import styles from './start.module.css'

const STEPS = [
  'Continue with your Google account.',
  'Tell us your child’s name or nickname.',
  'Play. Your child starts with the easiest games, at Violet.'
]

export function StartView() {
  const auth = useAuth()
  const signIn = useSignIn()
  const error = signIn.error?.message ?? auth.error

  if (auth.status === 'loading') return null
  if (auth.status === 'new' || auth.status === 'signed-in')
    return <Navigate to={homeFor(auth)} replace />

  return (
    <div className={base.page}>
      <PublicHeader nav={false} tryLink={false} />
      <div className={styles.layout}>
        <main className={styles.main}>
          <img className={styles.banner} src={firstWord} alt="" />
          <div className={styles.card}>
            <h1>Create your free account</h1>
            <p>It takes about a minute. No card needed.</p>
            <ol className={styles.steps}>
              {STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="button"
              className={cx(base.btn, base.primary)}
              onClick={signIn.google}
              disabled={signIn.pending}
            >
              <span className={styles.google}>
                <img src={googleLogo} alt="" width={18} height={18} />
              </span>
              {signIn.pending ? 'Opening Google…' : 'Continue with Google'}
            </button>
            <p>
              Already have an account?{' '}
              <Link className={styles.link} to="/login">
                Sign in
              </Link>
            </p>
          </div>
        </main>
        <div className={styles.aside}>
          <PicturePanel
            picture={firstWord}
            tone="#cfdad4"
            title="A few calm minutes a day"
            text="Short games your child plays at home, with you beside them."
          />
        </div>
      </div>
    </div>
  )
}
