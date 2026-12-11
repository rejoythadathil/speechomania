import {
  GoogleAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut
} from 'firebase/auth'
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSessionTimeout } from '@/hooks/use-session-timeout.js'
import { api, onSessionEnd } from '@/services/api.js'
import { auth } from '@/services/firebase.js'

const AuthContext = createContext(null)
const google = new GoogleAuthProvider()
google.setCustomParameters({ prompt: 'select_account' })

export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, error: null })
  const pendingGoogle = useRef(null)

  const loadProfile = useCallback(async (firebaseUser) => {
    try {
      const user = await api('/auth/me')
      setState({ status: 'signed-in', user, error: null })
    } catch (error) {
      const google = firebaseUser.providerData.some((item) => item.providerId === 'google.com')
      if (google && error.details?.[0]?.message === 'unknown') {
        setState({
          status: 'new',
          user: { email: firebaseUser.email, full_name: firebaseUser.displayName },
          error: null
        })
        return
      }
      await signOut(auth)
      setState({ status: 'signed-out', user: null, error: error.message })
    }
  }, [])

  const end = useCallback((message) => {
    setState({ status: 'signed-out', user: null, error: message })
    signOut(auth)
  }, [])

  useEffect(() => onSessionEnd(end), [end])
  useSessionTimeout(state.user?.session, end)

  useEffect(
    () =>
      onAuthStateChanged(auth, (firebaseUser) => {
        if (firebaseUser) {
          loadProfile(firebaseUser)
          return
        }
        setState((current) => ({ status: 'signed-out', user: null, error: current.error }))
      }),
    [loadProfile]
  )

  const value = useMemo(
    () => ({
      ...state,
      signIn: async (email, password) => {
        setState((current) => ({ ...current, error: null }))
        const { user } = await signInWithEmailAndPassword(auth, email, password)
        const credential = pendingGoogle.current
        pendingGoogle.current = null
        if (credential) await linkWithCredential(user, credential).catch(() => null)
      },
      signInWithGoogle: async () => {
        setState((current) => ({ ...current, error: null }))
        try {
          await signInWithPopup(auth, google)
        } catch (error) {
          if (error.code === 'auth/account-exists-with-different-credential') {
            pendingGoogle.current = GoogleAuthProvider.credentialFromError(error)
          }
          throw error
        }
      },
      signUp: async (childName) => {
        await api('/signup', {
          method: 'POST',
          body: { child_name: childName, consent_given: true }
        })
        await loadProfile(auth.currentUser)
      },
      setUser: (user) =>
        setState((current) => ({
          ...current,
          user: { ...user, session: current.user?.session }
        })),
      resetPassword: (email) => sendPasswordResetEmail(auth, email),
      signOut: async () => {
        await api('/auth/logout', { method: 'POST' }).catch(() => null)
        await signOut(auth)
      }
    }),
    [loadProfile, state]
  )

  return <AuthContext value={value}>{children}</AuthContext>
}

export const useAuth = () => use(AuthContext)

export function homeFor({ status, user }) {
  if (status === 'new') return '/welcome'
  return user?.role === 'parent' ? '/learn' : '/dashboard'
}
