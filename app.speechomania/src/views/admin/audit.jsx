import { RiFileListLine } from '@remixicon/react'
import { useState } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow
} from '@/components/base/table/table'
import { EmptyState } from '@/components/shared/empty-state.jsx'
import { ListPanel } from '@/components/shared/list-panel.jsx'
import { PageHeader } from '@/components/shared/page-header.jsx'
import { SelectField } from '@/components/shared/select-field.jsx'
import { StatusChip } from '@/components/shared/status-chip.jsx'
import { useListQuery } from '@/hooks/use-list-query.js'
import { formatDateTime, titleCase } from '@/utils/format'

const ENTITY_OPTIONS = [
  { id: 'all', label: 'Everything' },
  { id: 'child', label: 'Children' },
  { id: 'user', label: 'People' },
  { id: 'lesson', label: 'Lessons' },
  { id: 'remark', label: 'Remarks' },
  { id: 'change_request', label: 'Lesson suggestions' },
  { id: 'assessment', label: 'Assessments' },
  { id: 'attempt', label: 'Plays' },
  { id: 'settings', label: 'Settings' }
]

const describe = (action) => titleCase(action.split('.')[1] ?? action)

const RECORD = { attempt: 'Play', change_request: 'Suggestion', user: 'Person' }

export function AuditView() {
  const [entity, setEntity] = useState('all')
  const listQuery = useListQuery(
    '/audit',
    { entity_type: entity },
    { pageSize: 50, searchable: false }
  )
  const { list: audit, setPage } = listQuery

  return (
    <>
      <PageHeader
        title="Activity history"
        description="Who did what, and when. This includes every time someone opened a child’s page. Nothing here can be edited or deleted."
      />
      <ListPanel
        listQuery={listQuery}
        noun="events"
        toolbar={
          <>
            <SelectField
              size="sm"
              className="w-52"
              options={ENTITY_OPTIONS}
              value={entity}
              onChange={(value) => {
                setEntity(value)
                setPage(1)
              }}
            />
          </>
        }
      >
        {audit.data?.items.length ? (
          <Table aria-label="Activity history" size="sm">
            <TableHeader>
              <TableColumn isRowHeader>When</TableColumn>
              <TableColumn>Who</TableColumn>
              <TableColumn>What</TableColumn>
              <TableColumn>Record</TableColumn>
              <TableColumn>IP address</TableColumn>
            </TableHeader>
            <TableBody items={audit.data.items}>
              {(entry) => (
                <TableRow id={entry.id}>
                  <TableCell className="whitespace-nowrap">
                    {formatDateTime(entry.created_at)}
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {entry.actor_name ?? 'System'}
                      {entry.actor_role ? <StatusChip value={entry.actor_role} /> : null}
                    </span>
                  </TableCell>
                  <TableCell>{describe(entry.action)}</TableCell>
                  <TableCell>
                    <span className="text-text-secondary">
                      {RECORD[entry.entity_type] ?? titleCase(entry.entity_type)}
                    </span>{' '}
                    {entry.entity_label ? (
                      <span className="text-text-primary">{entry.entity_label}</span>
                    ) : (
                      <code className="text-caption-1-medium text-text-tertiary">
                        {entry.entity_id.slice(-8)}
                      </code>
                    )}
                  </TableCell>
                  <TableCell className="text-text-tertiary">{entry.ip ?? '—'}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            icon={RiFileListLine}
            title="No entries"
            description="Actions will be recorded here as people use the platform."
          />
        )}
      </ListPanel>
    </>
  )
}
