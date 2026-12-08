import { useEffect } from 'react'
import { useLocation, useNavigate, useParams, useRouteError } from 'react-router'
import styles from './learning-layout.module.css'

export function LearningErrorView() {
  const error = useRouteError()
  const { childId } = useParams()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const home = `/learn/${childId}`
  const atHome = pathname === home
  useEffect(() => console.error(error), [error])
  return (
    <div className={styles.state} role="alert">
      <p>Something went wrong.</p>
      <button
        type="button"
        className={styles.back}
        onClick={() => (atHome ? window.location.reload() : navigate(home))}
      >
        {atHome ? 'Try again' : 'Back to my games'}
      </button>
    </div>
  )
}
