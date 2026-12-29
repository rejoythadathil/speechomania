import { RiArchiveDrawerLine, RiArrowGoBackLine } from '@remixicon/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/base/buttons/button'
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow
} from '@/components/base/table/table'
import { Tab, TabList, Tabs } from '@/components/base/tabs/tabs'
import { EmptyState } from '@/components/shared/empty-state.jsx'
import { ListPanel } from '@/components/shared/list-panel.jsx'
import { PageHeader } from '@/components/shared/page-header.jsx'
import { useToast } from '@/components/shared/toast.jsx'
import { useListQuery } from '@/hooks/use-list-query.js'
import { useResource } from '@/hooks/use-resource.js'
import { api } from '@/services/api.js'
import { formatDate } from '@/utils/format'

const TYPES = [
  { id: 'children', label: 'Children' },
  { id: 'people', label: 'People' },
  { id: 'notes', label: 'Notes' },
  { id: 'lessons', label: 'Lesson drafts' },
  { id: 'assessments', label: 'Assessment drafts' }
]

const stateOf = (days) => (days === 0 ? 'Deleted' : 'In Backup')

export function BackupView() {
  const notify = useToast()
  const [type, setType] = useState('children')
  const [restoring, setRestoring] = useState(null)
  const summary = useResource('/backup')
  const listQuery = useListQuery(`/backup/${type}`, {}, { searchable: false })
  const { list: items, setPage } = listQuery
  const days = summary.data?.retention_days

  async function restore(item) {
    setRestoring(item.id)
    try {
      await api(`/backup/${type}/${item.id}/restore`, { method: 'POST' })
      notify(`${item.title} was restored`)
      items.reload()
      summary.reload()
    } catch (error) {
      notify(error.message, { status: 'error' })
    } finally {
      setRestoring(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Backup"
        description={
          days ? (
            <>
              Deleted items are in Backup for {days} days, then their state becomes Deleted. Nothing
              is removed, and you can restore an item at any time. Change the period in{' '}
              <Link to="/settings" className="text-accent-700 underline">
                Settings
              </Link>
              .
            </>
          ) : (
            'Deleted items are kept here, and you can restore them at any time.'
          )
        }
      />
      <Tabs
        selectedKey={type}
        onSelectionChange={(key) => {
          setType(key)
          setPage(1)
        }}
      >
        <TabList aria-label="Deleted items by kind">
          {TYPES.map((kind) => (
            <Tab key={kind.id} id={kind.id}>
              {kind.label}
              {summary.data ? ` (${summary.data.counts[kind.id]})` : ''}
            </Tab>
          ))}
        </TabList>
      </Tabs>
      <ListPanel listQuery={listQuery} noun="items">
        {items.data?.items.length ? (
          <Table aria-label="Deleted items" size="sm">
            <TableHeader>
              <TableColumn isRowHeader>Item</TableColumn>
              <TableColumn>Deleted</TableColumn>
              <TableColumn>State</TableColumn>
              <TableColumn> </TableColumn>
            </TableHeader>
            <TableBody items={items.data.items}>
              {(item) => (
                <TableRow id={item.id}>
                  <TableCell>
                    <span className="flex flex-col">
                      <span className="text-text-primary">{item.title}</span>
                      <span className="text-caption-1-medium text-text-tertiary">
                        {item.detail}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="flex flex-col">
                      {formatDate(item.deleted_at)}
                      <span className="text-caption-1-medium text-text-tertiary">
                        {item.deleted_by ? `by ${item.deleted_by}` : '—'}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="flex flex-col">
                      {stateOf(item.days_left)}
                      <span className="text-caption-1-medium text-text-tertiary">
                        {item.days_left === 0 ? 'since' : 'until'} {formatDate(item.purge_on)}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="secondary"
                      size="small"
                      leadingIcon={RiArrowGoBackLine}
                      onClick={() => restore(item)}
                      disabled={restoring === item.id}
                    >
                      {restoring === item.id ? 'Restoring…' : 'Restore'}
                    </Button>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            icon={RiArchiveDrawerLine}
            title="Nothing here"
            description="Deleted items of this kind are kept here, so they can be restored."
          />
        )}
      </ListPanel>
    </>
  )
}
