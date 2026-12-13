import { StatusChip } from '@/components/shared/status-chip.jsx'
import { formatDate, formatDateTime } from '@/utils/format'

export function DetailHeader({ eyebrow, record, description, actions }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-1">
        <span className="text-caption-1-semibold tracking-wide text-accent-700 uppercase">
          {eyebrow}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-title-1-semibold text-text-primary">{record.title}</h1>
          <StatusChip value={record.status} />
        </div>
        <span className="text-body-2-regular text-text-secondary">
          Created by {record.created_by_name} on {formatDate(record.created_at)}
          {record.published_at
            ? ` · Published ${formatDateTime(record.published_at)} by ${record.published_by_name}`
            : ''}
        </span>
        {description ? (
          <p className="max-w-3xl text-body-2-regular text-text-secondary">{description}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </header>
  )
}
