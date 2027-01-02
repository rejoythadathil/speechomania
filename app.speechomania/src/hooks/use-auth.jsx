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
import { progress } from '@/services/game-sync.js'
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
      if (error.status === 401 || error.status === 403) {
        await signOut(auth)
        setState({ status: 'signed-out', user: null, error: error.message })
        return
      }
      setState({ status: 'offline', user: null, error: error.message })
    }
  }, [])

  const end = useCallback((message) => {
    setState({ status: 'signed-out', user: null, error: message })
    signOut(auth)
  }, [])

  const expire = useCallback(
    async (message) => {
      await api('/auth/logout', { method: 'POST' }).catch(() => null)
      end(message)
    },
    [end]
  )

  const status = useRef(state.status)
  useEffect(() => {
    status.current = state.status
  }, [state.status])

  useEffect(
    () =>
      onSessionEnd((error) => {
        if (error.details[0].field === 'account' && status.current !== 'signed-in') return
        end(error.message)
      }),
    [end]
  )
  useSessionTimeout(state.user?.session, expire)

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

  useEffect(() => {
    if (state.status !== 'signed-in' || state.user?.role !== 'parent') return
    const sync = () => progress.recover().catch(() => null)
    sync()
    window.addEventListener('online', sync)
    window.addEventListener('focus', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('focus', sync)
    }
  }, [state.status, state.user?.id, state.user?.role])

  const value = useMemo(
    () => ({
      ...state,
      retry: () => {
        setState({ status: 'loading', user: null, error: null })
        if (auth.currentUser) loadProfile(auth.currentUser)
        else setState({ status: 'signed-out', user: null, error: null })
      },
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
