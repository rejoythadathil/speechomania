import { RiArrowLeftLine } from '@remixicon/react'
import { Link } from 'react-router'

export function BackLink({ to, children }) {
  return (
    <Link
      to={to}
      className="inline-flex w-fit items-center gap-1.5 text-body-2-medium text-text-secondary hover:text-text-primary"
    >
      <RiArrowLeftLine className="size-4" aria-hidden />
      {children}
    </Link>
  )
}
