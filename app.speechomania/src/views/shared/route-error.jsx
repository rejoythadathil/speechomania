import { RiErrorWarningLine } from '@remixicon/react'
import { useEffect } from 'react'
import { useRouteError } from 'react-router'
import { Button } from '@/components/base/buttons/button'
import { EmptyState } from '@/components/shared/empty-state.jsx'

export function RouteErrorView() {
  const error = useRouteError()
  useEffect(() => console.error(error), [error])
  return (
    <EmptyState
      icon={RiErrorWarningLine}
      title="Something went wrong"
      description="This page hit a problem. Reload it to try again."
      action={
        <Button variant="secondary" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      }
    />
  )
}
