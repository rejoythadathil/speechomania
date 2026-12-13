import { RiAddLine, RiClipboardLine } from '@remixicon/react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow
} from '@/components/base/table/table'
import { EmptyState } from '@/components/shared/empty-state.jsx'
import { FormModal } from '@/components/shared/form-modal.jsx'
import { ListPanel } from '@/components/shared/list-panel.jsx'
import { PageHeader } from '@/components/shared/page-header.jsx'
import { SearchInput } from '@/components/shared/search-input.jsx'
import { SelectField } from '@/components/shared/select-field.jsx'
import { StatusChip } from '@/components/shared/status-chip.jsx'
import { useAuth } from '@/hooks/use-auth.jsx'
import { useListQuery } from '@/hooks/use-list-query.js'
import { api } from '@/services/api.js'
import { useSubmit } from '@/hooks/use-submit.js'
import { formatDate } from '@/utils/format'

const STATUS_OPTIONS = [
  { id: 'all', label: 'All statuses' },
  { id: 'draft', label: 'Drafts' },
  { id: 'published', label: 'Published' },
  { id: 'archived', label: 'Archived' }
]

const MENTOR_OPTIONS = STATUS_OPTIONS.filter((option) => option.id !== 'draft')

function NewAssessmentModal({ isOpen, onOpenChange }) {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const create = useSubmit(async () => {
    const assessment = await api('/assessments', { method: 'POST', body: { title } })
    navigate(`/assessments/${assessment.id}`)
  })

  return (
    <FormModal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="New assessment"
      description="It starts as a draft. Pick questions from lessons, set the scoring, then publish it."
      submit={create}
      onSubmit={create.run}
      submitLabel="Create draft"
      pendingLabel="Creating…"
      canSubmit={Boolean(title.trim())}
    >
      <Input
        label="Title"
        value={title}
        autoFocus
        isRequired
        onChange={setTitle}
        isInvalid={Boolean(create.errors.title)}
        hint={create.errors.title}
      />
    </FormModal>
  )
}

export function AssessmentsView() {
  const [params] = useSearchParams()
  return <AssessmentsList key={params.get('q') ?? ''} />
}

function AssessmentsList() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isAdmin = user.role === 'admin'
  const [status, setStatus] = useState(isAdmin ? 'all' : 'published')
  const [creating, setCreating] = useState(false)
  const listQuery = useListQuery('/assessments', { status })
  const { list: assessments, setPage } = listQuery

  return (
    <>
      <PageHeader
        title="Assessments"
        description={
          isAdmin
            ? 'Build assessments from lesson questions, set how they are scored, and see every result.'
            : 'Give assessments to your children and follow their scores.'
        }
        actions={
          isAdmin ? (
            <Button leadingIcon={RiAddLine} onClick={() => setCreating(true)}>
              New assessment
            </Button>
          ) : null
        }
      />
      <ListPanel
        listQuery={listQuery}
        noun="assessments"
        toolbar={
          <>
            <SearchInput
              label="Search assessments"
              placeholder="Search assessments"
              value={listQuery.search}
              onChange={listQuery.setSearch}
            />
            <SelectField
              size="sm"
              className="w-44"
              options={isAdmin ? STATUS_OPTIONS : MENTOR_OPTIONS}
              value={status}
              onChange={(value) => {
                setStatus(value)
                setPage(1)
              }}
            />
          </>
        }
      >
        {assessments.data?.items.length ? (
          <Table aria-label="Assessments" onRowAction={(id) => navigate(`/assessments/${id}`)}>
            <TableHeader>
              <TableColumn isRowHeader>Assessment</TableColumn>
              <TableColumn>Questions</TableColumn>
              <TableColumn>Status</TableColumn>
              <TableColumn>{isAdmin ? 'Assigned' : 'My children'}</TableColumn>
              <TableColumn>Completed</TableColumn>
              <TableColumn>Published</TableColumn>
            </TableHeader>
            <TableBody items={assessments.data.items}>
              {(assessment) => (
                <TableRow id={assessment.id} className="cursor-pointer">
                  <TableCell>
                    <span className="flex flex-col">
                      <span className="text-body-medium text-text-primary">{assessment.title}</span>
                      <span className="text-caption-1-medium text-text-tertiary">
                        {assessment.max_score} points
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>{assessment.question_count}</TableCell>
                  <TableCell>
                    <StatusChip value={assessment.status} />
                  </TableCell>
                  <TableCell>{assessment.assigned}</TableCell>
                  <TableCell>{assessment.completed}</TableCell>
                  <TableCell>{formatDate(assessment.published_at)}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            icon={RiClipboardLine}
            title="No assessments found"
            description={
              isAdmin
                ? 'Create the first assessment to get started.'
                : 'No assessments have been published yet.'
            }
          />
        )}
      </ListPanel>
      {creating ? <NewAssessmentModal isOpen onOpenChange={setCreating} /> : null}
    </>
  )
}
