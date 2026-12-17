import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { Button } from '@/components/base/buttons/button'
import { LinkButton } from '@/components/base/buttons/link-button'
import { Input } from '@/components/base/input/input'
import { BrandMark } from '@/components/shared/brand-mark.jsx'
import { FormAlert } from '@/components/shared/form-alert.jsx'
import { homeFor, useAuth } from '@/hooks/use-auth.jsx'
import { useSubmit } from '@/hooks/use-submit.js'
import googleLogo from '@/assets/brands/google.svg'
import heroTogether from '@/assets/people/hero-together.webp'
import styles from './login.module.css'
import { PicturePanel } from './picture-panel.jsx'

const NO_MATCH =
  'That email and password do not match. If you usually use Google, choose Continue with Google. Otherwise try again or reset your password.'

const SIGN_IN_ERRORS = {
  'auth/invalid-credential': NO_MATCH,
  'auth/wrong-password': NO_MATCH,
  'auth/user-not-found': NO_MATCH,
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/user-disabled': 'This account is not active. Contact Speechomania.',
  'auth/account-exists-with-different-credential':
    'This email already has a password. Sign in with it once below and Google will work from then on.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.'
}
const QUIET = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

const sameApp = (from) =>
  from?.pathname?.startsWith('/') && !from.pathname.startsWith('//')
    ? `${from.pathname}${from.search ?? ''}`
    : null

export function LoginView() {
  const auth = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState(null)
  const signIn = useSubmit(async (attempt) => {
    setNotice(null)
    try {
      await attempt()
    } catch (caught) {
      if (QUIET.includes(caught.code)) return
      throw { message: SIGN_IN_ERRORS[caught.code] ?? 'We could not sign you in. Try again.' }
    }
  })

  if (auth.status === 'new') return <Navigate to={homeFor(auth)} replace />
  if (auth.status === 'signed-in')
    return <Navigate to={sameApp(location.state?.from) ?? homeFor(auth)} replace />

  function submit(event) {
    event.preventDefault()
    signIn.run(() => auth.signIn(email.trim(), password))
  }

  async function reset() {
    if (!email.trim()) {
      signIn.setError({ message: 'Enter your email first, then choose “Forgot password”.' })
      return
    }
    await auth.resetPassword(email.trim()).catch(() => null)
    signIn.setError(null)
    setNotice('If that email has an account, a reset link is on its way.')
  }

  return (
    <div className={styles.page}>
      <div className={styles.side}>
        <Link to="/" className={styles.brand}>
          <BrandMark size={36} />
          <span className="font-display text-headline-semibold text-text-primary">
            Speechomania
          </span>
        </Link>
        <main className={styles.main}>
          <form className={styles.form} onSubmit={submit} noValidate>
            <div className="flex flex-col gap-1">
              <h1 className="font-display text-display-4-semibold text-text-primary">
                Welcome back
              </h1>
              <p className="text-body-regular text-text-secondary">
                Use the email Speechomania invited you with.
              </p>
            </div>
            <FormAlert error={signIn.error ?? (auth.error ? { message: auth.error } : null)} />
            {notice ? (
              <p
                role="status"
                className="rounded-2xl bg-brand-teal-soft px-3 py-2.5 text-body-2-medium text-brand-teal"
              >
                {notice}
              </p>
            ) : null}
            <Button
              variant="secondary"
              onClick={() => signIn.run(() => auth.signInWithGoogle())}
              disabled={signIn.pending}
            >
              <img src={googleLogo} alt="" width={18} height={18} className="mr-2" />
              Continue with Google
            </Button>
            <div className={styles.or}>
              <span>or</span>
            </div>
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={setEmail}
              isRequired
            />
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={setPassword}
              isRequired
            />
            <Button type="submit" disabled={signIn.pending || !email || !password}>
              {signIn.pending ? 'Signing in…' : 'Sign in'}
            </Button>
            <LinkButton
              variant="secondary"
              size="small"
              type="button"
              onClick={reset}
              className="self-center"
            >
              Forgot password
            </LinkButton>
            <p className="text-center text-body-2-regular text-text-secondary">
              New to Speechomania?{' '}
              <Link to="/start" className="font-semibold text-text-primary underline">
                Try it free
              </Link>
            </p>
          </form>
        </main>
        <footer className={styles.footer}>
          A product of Autism Synergies · <Link to="/privacy">Privacy</Link> ·{' '}
          <Link to="/terms">Terms</Link>
        </footer>
      </div>
      <div className={styles.aside}>
        <PicturePanel
          picture={heroTogether}
          tone="#f5ead4"
          title="Speech games for autistic children"
          text="Flashcards first, then a game with the same words."
        />
      </div>
    </div>
  )
}
