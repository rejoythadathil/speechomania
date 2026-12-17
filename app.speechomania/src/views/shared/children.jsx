import { RiAddLine, RiUserHeartLine } from '@remixicon/react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Avatar } from '@/components/base/avatar/avatar'
import { Button } from '@/components/base/buttons/button'
import { Checkbox } from '@/components/base/checkbox/checkbox'
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow
} from '@/components/base/table/table'
import { ExportButton } from '@/components/shared/export-button.jsx'
import { EmptyState } from '@/components/shared/empty-state.jsx'
import { ListPanel } from '@/components/shared/list-panel.jsx'
import { PageHeader } from '@/components/shared/page-header.jsx'
import { SearchInput } from '@/components/shared/search-input.jsx'
import { SelectField } from '@/components/shared/select-field.jsx'
import { StatusChip } from '@/components/shared/status-chip.jsx'
import { useToast } from '@/components/shared/toast.jsx'
import { useAuth } from '@/hooks/use-auth.jsx'
import { useListQuery } from '@/hooks/use-list-query.js'
import { age, formatDate, initials } from '@/utils/format'
import { ChildFormModal } from './child-form.jsx'

const STATUS_OPTIONS = [
  { id: 'all', label: 'All statuses' },
  { id: 'active', label: 'Active' },
  { id: 'inactive', label: 'Inactive' }
]

export function ChildrenView() {
  const [params] = useSearchParams()
  return <ChildrenList key={params.get('q') ?? ''} />
}

function ChildrenList() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()
  const [status, setStatus] = useState('all')
  const [adding, setAdding] = useState(false)
  const [params] = useSearchParams()
  const unassigned = params.get('unassigned') === '1'
  const listQuery = useListQuery('/children', { status, unassigned: unassigned || undefined })
  const { list: children, q, query, setPage, setParam } = listQuery
  const canAdd = user.role === 'admin' || user.role === 'parent'

  return (
    <>
      <PageHeader
        title={user.role === 'admin' ? 'Children' : 'My children'}
        description={
          user.role === 'admin'
            ? 'Every child enrolled with Speechomania, their parent and their mentor.'
            : undefined
        }
        actions={
          canAdd ? (
            <Button leadingIcon={RiAddLine} onClick={() => setAdding(true)}>
              Add child
            </Button>
          ) : null
        }
      />
      <ListPanel
        listQuery={listQuery}
        noun="children"
        toolbar={
          <>
            <SearchInput
              label="Search children"
              placeholder="Search by name"
              value={listQuery.search}
              onChange={listQuery.setSearch}
            />
            {user.role === 'admin' ? (
              <>
                <SelectField
                  size="sm"
                  className="w-44"
                  options={STATUS_OPTIONS}
                  value={status}
                  onChange={(value) => {
                    setStatus(value)
                    setPage(1)
                  }}
                />
                <Checkbox
                  isSelected={unassigned}
                  onChange={(value) => setParam('unassigned', value ? '1' : null)}
                >
                  Waiting for a mentor
                </Checkbox>
              </>
            ) : null}
            {user.role !== 'parent' && children.data?.total ? (
              <span className="ml-auto">
                <ExportButton path="/exports/children" query={query} />
              </span>
            ) : null}
          </>
        }
      >
        {children.data?.items.length ? (
          <Table aria-label="Children" onRowAction={(id) => navigate(`/children/${id}`)}>
            <TableHeader>
              <TableColumn isRowHeader>Name</TableColumn>
              {user.role !== 'parent' ? <TableColumn>Parent</TableColumn> : null}
              {user.role !== 'mentor' ? <TableColumn>Mentor</TableColumn> : null}
              <TableColumn>Lessons</TableColumn>
              <TableColumn>Status</TableColumn>
              <TableColumn>Added</TableColumn>
            </TableHeader>
            <TableBody items={children.data.items}>
              {(child) => (
                <TableRow id={child.id} className="cursor-pointer">
                  <TableCell>
                    <span className="flex items-center gap-3">
                      <Avatar
                        size="sm"
                        color="blue"
                        src={child.photo_url ?? undefined}
                        initials={initials(child.display_name)}
                      />
                      <span className="flex flex-col">
                        <span className="text-body-medium text-text-primary">
                          {child.display_name}
                        </span>
                        {age(child.date_of_birth) !== null ? (
                          <span className="text-caption-1-medium text-text-tertiary">
                            {age(child.date_of_birth)} years
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </TableCell>
                  {user.role !== 'parent' ? <TableCell>{child.parent_name}</TableCell> : null}
                  {user.role !== 'mentor' ? (
                    <TableCell>
                      {child.mentor_name ?? (
                        <span className="text-text-tertiary">Not assigned</span>
                      )}
                    </TableCell>
                  ) : null}
                  <TableCell>{child.assigned_lessons.length}</TableCell>
                  <TableCell>
                    <StatusChip value={child.status} />
                  </TableCell>
                  <TableCell>{formatDate(child.created_at)}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            icon={RiUserHeartLine}
            title={q || unassigned || status !== 'all' ? 'No children match' : 'No children yet'}
            description={
              user.role === 'mentor'
                ? 'Children assigned to you by Speechomania will appear here.'
                : 'Add a child to get started.'
            }
          />
        )}
      </ListPanel>
      {adding ? (
        <ChildFormModal
          isOpen={adding}
          onOpenChange={setAdding}
          onSaved={(child) => {
            notify(`${child.display_name} was added`)
            navigate(`/children/${child.id}`)
          }}
        />
      ) : null}
    </>
  )
}
