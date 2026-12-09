import { useCallback, useEffect, useState } from 'react'
import { api } from '@/services/api.js'

export function visibleState(state, path) {
  if (state.path === path) return state
  return { path, data: null, error: null, loading: Boolean(path) }
}

export function useResource(path, query) {
  const key = JSON.stringify([path, query ?? null])
  const [state, setState] = useState({ path, data: null, error: null, loading: Boolean(path) })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const [currentPath, currentQuery] = JSON.parse(key)
    if (!currentPath) return undefined
    let active = true
    setState((current) => ({ ...visibleState(current, currentPath), loading: true }))
    api(currentPath, { query: currentQuery ?? undefined })
      .then((data) => active && setState({ path: currentPath, data, error: null, loading: false }))
      .catch(
        (error) => active && setState({ path: currentPath, data: null, error, loading: false })
      )
    return () => {
      active = false
    }
  }, [key, version])

  const reload = useCallback(() => setVersion((current) => current + 1), [])
  const { data, error, loading } = visibleState(state, path)
  return { data, error, loading, reload }
}
