import { RiPlayLine } from '@remixicon/react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import { Textarea } from '@/components/base/textarea/textarea'
import { ConfirmDialog } from '@/components/shared/confirm-dialog.jsx'
import { BackLink } from '@/components/shared/back-link.jsx'
import { DataState } from '@/components/shared/data-state.jsx'
import { DetailHeader } from '@/components/shared/detail-header.jsx'
import { FormAlert } from '@/components/shared/form-alert.jsx'
import { ListFooter } from '@/components/shared/list-footer.jsx'
import { Panel } from '@/components/shared/panel.jsx'
import { useToast } from '@/components/shared/toast.jsx'
import { useAuth } from '@/hooks/use-auth.jsx'
import { useResource } from '@/hooks/use-resource.js'
import { useSubmit } from '@/hooks/use-submit.js'
import { api } from '@/services/api.js'
import { QuestionsEditor } from './assessment-builder.jsx'
import { AssignPanel, ResultsSection } from './assessment-results.jsx'
import { SettingsPanel } from './assessment-settings.jsx'
import { StepCard } from './lesson-content.jsx'

const AssessmentPreview = lazy(() =>
  import('@/views/child/preview-player.jsx').then((module) => ({
    default: module.AssessmentPreview
  }))
)

const QUESTIONS_PER_PAGE = 10

function QuestionsPanel({ assessment }) {
  const [page, setPage] = useState(1)
  const items = assessment.items
  const start = (page - 1) * QUESTIONS_PER_PAGE
  const data = {
    items: items.slice(start, start + QUESTIONS_PER_PAGE),
    page,
    page_size: QUESTIONS_PER_PAGE,
    total: items.length,
    total_pages: Math.max(1, Math.ceil(items.length / QUESTIONS_PER_PAGE))
  }
  return (
    <Panel
      title="Questions"
      description={`${items.length} questions · ${assessment.max_score} points`}
      footer={<ListFooter data={data} page={page} onPage={setPage} noun="questions" />}
    >
      <ol className="grid gap-2 md:grid-cols-2">
        {data.items.map((item, offset) => (
          <StepCard
            key={start + offset}
            player={item.player}
            step={item.step}
            index={start + offset}
          />
        ))}
      </ol>
    </Panel>
  )
}

const toInput = ({ lesson_id: lessonId, step_index: stepIndex, points }) => ({
  lesson_id: lessonId,
  step_index: stepIndex,
  ...(points ? { points } : {})
})

const draftOf = ({ title, description, settings, items }) =>
  JSON.stringify([title.trim(), (description ?? '').trim(), settings, items.map(toInput)])

const questionErrors = (error) =>
  Object.fromEntries(
    (error?.details ?? [])
      .filter((detail) => detail.field.startsWith('items.'))
      .map((detail) => [Number(detail.field.split('.')[1]), detail.message])
  )

function DraftEditor({ assessment, onSaved, onDirty }) {
  const notify = useToast()
  const [title, setTitle] = useState(assessment.title)
  const [description, setDescription] = useState(assessment.description ?? '')
  const [items, setItems] = useState(assessment.items)
  const [settings, setSettings] = useState(assessment.settings)
  const save = useSubmit(async () => {
    const saved = await api(`/assessments/${assessment.id}`, {
      method: 'PATCH',
      body: { title, description, settings, items: items.map(toInput) }
    })
    setItems(saved.items)
    onSaved(saved)
    notify('Draft saved')
  })
  const dirty = draftOf({ title, description, settings, items }) !== draftOf(assessment)

  useEffect(() => onDirty(dirty), [dirty, onDirty])

  function changeItems(next) {
    setItems(next)
    save.setError(null)
  }

  return (
    <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-2.5">
        <Panel
          title="Details"
          actions={
            <Button onClick={save.run} disabled={save.pending || !title.trim()}>
              {save.pending ? 'Saving…' : 'Save draft'}
            </Button>
          }
        >
          <div className="flex flex-col gap-3">
            <FormAlert error={save.error} />
            <Input label="Title" value={title} onChange={setTitle} isRequired />
            <Textarea
              label="Notes for mentors (optional)"
              value={description}
              onChange={setDescription}
              rows={2}
              autoResize
              maxLength={2000}
            />
          </div>
        </Panel>
        <QuestionsEditor
          items={items}
          defaultPoints={settings.scoring.points}
          errors={questionErrors(save.error)}
          onChange={changeItems}
        />
      </div>
      <SettingsPanel settings={settings} onChange={setSettings} />
    </div>
  )
}

export function AssessmentDetailView() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()
  const isAdmin = user.role === 'admin'
  const resource = useResource(`/assessments/${id}`)
  const [data, setData] = useState(null)
  const [modal, setModal] = useState(null)
  const [previewing, setPreviewing] = useState(false)
  const [version, setVersion] = useState(0)
  const [dirty, setDirty] = useState(false)

  useEffect(() => setData(resource.data), [resource.data])

  async function act(path, method, message) {
    await api(`/assessments/${data.id}${path}`, { method })
    notify(message)
    resource.reload()
  }

  return (
    <>
      <BackLink to="/assessments">All assessments</BackLink>
      <DataState
        loading={resource.loading && !data}
        error={resource.error}
        onRetry={resource.reload}
      >
        {data ? (
          <>
            <DetailHeader
              eyebrow={`Assessment · ${data.question_count} questions · ${data.max_score} points`}
              record={data}
              description={data.description}
              actions={
                <>
                  {data.items.length ? (
                    <Button
                      variant="secondary"
                      leadingIcon={RiPlayLine}
                      onClick={() => setPreviewing(true)}
                    >
                      Play preview
                    </Button>
                  ) : null}
                  {isAdmin && data.status === 'draft' ? (
                    <>
                      <Button variant="secondary" onClick={() => setModal('delete')}>
                        Delete draft
                      </Button>
                      <Button
                        onClick={() => setModal('publish')}
                        disabled={dirty}
                        title={dirty ? 'Save the draft before publishing' : undefined}
                      >
                        Publish
                      </Button>
                    </>
                  ) : null}
                  {isAdmin && data.status === 'published' ? (
                    <Button variant="secondary" onClick={() => setModal('archive')}>
                      Archive
                    </Button>
                  ) : null}
                </>
              }
            />

            {isAdmin && data.status === 'draft' ? (
              <>
                {dirty ? (
                  <p className="text-body-2-regular text-text-tertiary">
                    You have unsaved changes. Save the draft before publishing.
                  </p>
                ) : null}
                <DraftEditor key={data.id} assessment={data} onSaved={setData} onDirty={setDirty} />
              </>
            ) : (
              <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
                <div className="flex min-w-0 flex-col gap-2.5">
                  <ResultsSection
                    key={version}
                    assessment={data}
                    onChanged={() => setVersion((current) => current + 1)}
                  />
                  <QuestionsPanel assessment={data} />
                </div>
                <div className="flex min-w-0 flex-col gap-2.5">
                  {data.status === 'published' ? (
                    <AssignPanel
                      assessment={data}
                      onAssigned={() => setVersion((current) => current + 1)}
                    />
                  ) : null}
                  <SettingsPanel settings={data.settings} />
                </div>
              </div>
            )}

            {previewing ? (
              <Suspense fallback={null}>
                <AssessmentPreview assessment={data} onClose={() => setPreviewing(false)} />
              </Suspense>
            ) : null}
            <ConfirmDialog
              isOpen={modal === 'publish'}
              onOpenChange={() => setModal(null)}
              tone="primary"
              title="Publish this assessment?"
              message="Once published, its questions and settings are fixed and mentors can assign it."
              confirmLabel="Publish"
              onConfirm={() => act('/publish', 'POST', 'Assessment published')}
            />
            <ConfirmDialog
              isOpen={modal === 'delete'}
              onOpenChange={() => setModal(null)}
              title="Delete this draft?"
              message="The draft and its questions are removed from the list. It moves to Backup, where an admin can restore it until the backup period ends; then it is deleted for good."
              confirmLabel="Delete draft"
              onConfirm={async () => {
                await api(`/assessments/${data.id}`, { method: 'DELETE' })
                notify('Draft deleted')
                navigate('/assessments')
              }}
            />
            <ConfirmDialog
              isOpen={modal === 'archive'}
              onOpenChange={() => setModal(null)}
              title="Archive this assessment?"
              message="It can no longer be assigned or started. Results are kept."
              confirmLabel="Archive"
              onConfirm={() => act('', 'DELETE', 'Assessment archived')}
            />
          </>
        ) : null}
      </DataState>
    </>
  )
}
