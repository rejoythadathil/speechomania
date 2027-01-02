import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { Button } from '@/components/base/buttons/button'
import { LinkButton } from '@/components/base/buttons/link-button'
import { Input } from '@/components/base/input/input'
import { BrandMark } from '@/components/shared/brand-mark.jsx'
import { FormAlert } from '@/components/shared/form-alert.jsx'
import { SupportLink, hasSupport } from '@/components/shared/support-link.jsx'
import { homeFor, useAuth } from '@/hooks/use-auth.jsx'
import googleLogo from '@/assets/brands/google.svg'
import heroTogether from '@/assets/people/hero-together.webp'
import styles from './login.module.css'
import { PicturePanel } from './picture-panel.jsx'
import { useSignIn } from './use-sign-in.js'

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
  const signIn = useSignIn()

  if (auth.status === 'new') return <Navigate to={homeFor(auth)} replace />
  if (auth.status === 'signed-in')
    return <Navigate to={sameApp(location.state?.from) ?? homeFor(auth)} replace />

  function submit(event) {
    event.preventDefault()
    setNotice(null)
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
          <BrandMark height={44} />
        </Link>
        <main className={styles.main}>
          <form className={styles.form} onSubmit={submit} noValidate>
            <div className="flex flex-col gap-1">
              <h1 className="font-display text-display-4-semibold text-text-primary">
                Welcome back
              </h1>
              <p className="text-body-regular text-text-secondary">
                Sign in with Google, or with your email and password.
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
            <Button variant="secondary" onClick={signIn.google} disabled={signIn.pending}>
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
                Create a free account
              </Link>
            </p>
          </form>
        </main>
        <footer className={styles.footer}>
          A product of Autism Synergies · <Link to="/privacy">Privacy</Link> ·{' '}
          <Link to="/terms">Terms</Link>
          {hasSupport ? ' · ' : null}
          <SupportLink>Help</SupportLink>
        </footer>
      </div>
      <div className={styles.aside}>
        <PicturePanel
          picture={heroTogether}
          tone="#f5ead4"
          title="Every little step opens a world of possibilities"
          text="Picture cards first, then a game with the same words."
        />
      </div>
    </div>
  )
}
