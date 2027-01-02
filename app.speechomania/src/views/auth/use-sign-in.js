import { useSubmit } from '@/hooks/use-submit.js'
import { useAuth } from '@/hooks/use-auth.jsx'

const NO_MATCH =
  'That email and password do not match. If you usually use Google, choose Continue with Google. Otherwise try again or reset your password.'

const ERRORS = {
  'auth/invalid-credential': NO_MATCH,
  'auth/wrong-password': NO_MATCH,
  'auth/user-not-found': NO_MATCH,
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/user-disabled': 'This account is not active. Contact Speechomania.',
  'auth/account-exists-with-different-credential':
    'This email already has a password. Sign in with it once on the sign-in page and Google will work from then on.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.'
}
const QUIET = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

export function useSignIn() {
  const auth = useAuth()
  const signIn = useSubmit(async (attempt) => {
    try {
      await attempt()
    } catch (caught) {
      if (QUIET.includes(caught.code)) return
      throw { message: ERRORS[caught.code] ?? 'We could not sign you in. Try again.' }
    }
  })
  return { ...signIn, google: () => signIn.run(() => auth.signInWithGoogle()) }
}
