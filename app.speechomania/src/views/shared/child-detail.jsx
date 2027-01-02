import {
  RiBookOpenLine,
  RiFilePdf2Line,
  RiLockLine,
  RiPencilLine,
  RiPlayLine,
  RiPrinterLine,
  RiSearchLine
} from '@remixicon/react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button } from '@/components/base/buttons/button'
import { Checkbox } from '@/components/base/checkbox/checkbox'
import { Chip } from '@/components/base/badges/chip'
import { Input } from '@/components/base/input/input'
import { ConfirmDialog } from '@/components/shared/confirm-dialog.jsx'
import { BackLink } from '@/components/shared/back-link.jsx'
import { DataState } from '@/components/shared/data-state.jsx'
import { ExportButton } from '@/components/shared/export-button.jsx'
import { EmptyState } from '@/components/shared/empty-state.jsx'
import { FormAlert } from '@/components/shared/form-alert.jsx'
import { ListFooter } from '@/components/shared/list-footer.jsx'
import { Modal } from '@/components/shared/modal.jsx'
import { Panel } from '@/components/shared/panel.jsx'
import { PersonPicker } from '@/components/shared/person-picker.jsx'
import { SelectField } from '@/components/shared/select-field.jsx'
import { StatusChip } from '@/components/shared/status-chip.jsx'
import { useToast } from '@/components/shared/toast.jsx'
import { useAuth } from '@/hooks/use-auth.jsx'
import { useDebounced } from '@/hooks/use-debounced.js'
import { useResource } from '@/hooks/use-resource.js'
import { api } from '@/services/api.js'
import { useSubmit } from '@/hooks/use-submit.js'
import { age, formatDate, titleCase } from '@/utils/format'
import { ChildFormModal } from './child-form.jsx'
import { ChildPhoto, useChildPhoto } from './child-photo.jsx'
import { ChildAssessmentsPanel } from './child-assessments.jsx'
import { RemarksPanel } from './remarks-panel.jsx'
import { GameTag } from './lesson-content.jsx'
import { sceneFor } from '@/components/child/scenes.js'

const SENSORY_LABELS = {
  motion: { reduced: 'Reduced motion', normal: 'Normal motion' },
  sound: { normal: 'Normal sound', quiet: 'Quiet sound', off: 'Sound off' },
  colour: { low: 'Soft colours', normal: 'Full colours' }
}

const LESSON_PAGE = 10

const pageOfList = (list, page, pageSize) => ({
  page,
  page_size: pageSize,
  total: list.length,
  total_pages: Math.max(1, Math.ceil(list.length / pageSize))
})

function Detail({ label, children }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-caption-1-medium text-text-tertiary">{label}</dt>
      <dd className="text-body-regular text-text-primary">{children}</dd>
    </div>
  )
}

function MentorModal({ child, isOpen, onOpenChange, onSaved }) {
  const [mentorId, setMentorId] = useState(child.mentor_id ?? 'none')
  const save = useSubmit(async () => {
    onSaved(
      await api(`/children/${child.id}/mentor`, {
        method: 'PUT',
        body: { mentor_id: mentorId === 'none' ? null : mentorId }
      })
    )
    onOpenChange(false)
  })

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Assign a mentor"
      description="The previous mentor loses access straight away. Remarks stay with the child."
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => save.run()} disabled={save.pending}>
            {save.pending ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <FormAlert error={save.error} />
      <PersonPicker
        label="Mentor"
        role="mentor"
        placeholder="Search mentors by name or email"
        value={mentorId}
        initialLabel={child.mentor_name ?? 'No mentor'}
        extraOption={{
          id: 'none',
          label: 'No mentor',
          detail: 'Leave this child without a mentor'
        }}
        onChange={setMentorId}
      />
    </Modal>
  )
}

function LessonsModal({ child, isOpen, onOpenChange, onSaved }) {
  const [selected, setSelected] = useState(
    () =>
      new Set(
        child.assigned_lessons.filter((slug) =>
          child.lessons.some((lesson) => lesson.slug === slug)
        )
      )
  )
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounced(search.trim(), 200)
  const lessons = useResource('/lessons', {
    status: 'published',
    q: q || undefined,
    page,
    page_size: 10
  })
  const shown = lessons.data?.items ?? []

  function toggle(slug, on) {
    setSelected((current) => {
      const next = new Set(current)
      if (on) next.add(slug)
      else next.delete(slug)
      return next
    })
  }

  const save = useSubmit(async () => {
    onSaved(
      await api(`/children/${child.id}/lessons`, {
        method: 'PUT',
        body: { slugs: [...selected] }
      })
    )
    onOpenChange(false)
  })

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`Lessons for ${child.display_name}`}
      description={`Only published lessons can be assigned. ${selected.size} chosen.`}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => save.run()} disabled={save.pending || !lessons.data}>
            {save.pending ? 'Saving…' : 'Save lessons'}
          </Button>
        </>
      }
    >
      <FormAlert error={save.error} />
      <Input
        aria-label="Search lessons"
        placeholder="Search lessons"
        leadingIcon={RiSearchLine}
        value={search}
        onChange={(value) => {
          setSearch(value)
          setPage(1)
        }}
      />
      <DataState
        loading={lessons.loading && !lessons.data}
        error={lessons.error}
        onRetry={lessons.reload}
      >
        {shown.length ? (
          <div className="flex flex-col gap-2">
            {shown.map((lesson) => (
              <Checkbox
                key={lesson.slug}
                isSelected={selected.has(lesson.slug)}
                onChange={(on) => toggle(lesson.slug, on)}
              >
                {lesson.title}{' '}
                <span className="text-text-tertiary">
                  · {lesson.tag ?? sceneFor(lesson.player).tag} · {lesson.step_count} steps
                </span>
              </Checkbox>
            ))}
          </div>
        ) : (
          <p className="text-body-regular text-text-secondary">
            {q ? 'No published lesson matches.' : 'There are no published lessons yet.'}
          </p>
        )}
        <ListFooter data={lessons.data} page={page} onPage={setPage} noun="lessons" />
      </DataState>
    </Modal>
  )
}

function PinModal({ child, isOpen, onOpenChange, onSaved }) {
  const [pin, setPin] = useState('')
  const save = useSubmit(async (value) => {
    onSaved(await api(`/children/${child.id}`, { method: 'PATCH', body: { pin: value } }))
    onOpenChange(false)
  })

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Learning PIN"
      description={`${child.display_name} needs a grown-up to leave the learning app. With a PIN, leaving asks for it; without one, a grown-up presses and holds the lock button.`}
      footer={
        <>
          {child.has_pin ? (
            <Button variant="secondary" onClick={() => save.run(null)} disabled={save.pending}>
              Remove PIN
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => save.run(pin)} disabled={save.pending || pin.length !== 4}>
            {save.pending ? 'Saving…' : 'Save PIN'}
          </Button>
        </>
      }
    >
      <FormAlert error={save.alert} />
      <Input
        label={child.has_pin ? 'New 4-digit PIN' : '4-digit PIN'}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        value={pin}
        onChange={(value) => setPin(value.replace(/\D/g, '').slice(0, 4))}
        isInvalid={Boolean(save.errors.pin)}
        hint={
          save.errors.pin ?? 'Only you should know it. It is stored hashed and never shown again.'
        }
        autoFocus
      />
    </Modal>
  )
}

export function ChildDetailView() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()
  const child = useResource(`/children/${id}`)
  const [modal, setModal] = useState(null)
  const [lessonPage, setLessonPage] = useState(1)
  const lessonFor = (slug) => child.data?.lessons?.find((lesson) => lesson.slug === slug)
  const titleFor = (slug) => lessonFor(slug)?.title ?? titleCase(slug.replaceAll('-', ' '))
  const data = child.data
  const canEditProfile = user.role === 'admin' || user.role === 'parent'
  const photo = useChildPhoto({ id }, child.reload)
  const removeVerb = user.role === 'parent' ? 'Remove' : 'Delete'
  const canAssignLessons = user.role === 'admin' || user.role === 'mentor'

  function saved(message) {
    return () => {
      notify(message)
      child.reload()
    }
  }

  return (
    <>
      <BackLink to="/children">{user.role === 'admin' ? 'All children' : 'My children'}</BackLink>
      <DataState loading={child.loading && !data} error={child.error} onRetry={child.reload}>
        {data ? (
          <>
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ChildPhoto child={data} photo={canEditProfile ? photo : null} />
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-title-1-semibold text-text-primary">
                      {data.display_name}
                    </h1>
                    <StatusChip value={data.status} />
                  </div>
                  <span className="text-body-regular text-text-secondary">
                    {age(data.date_of_birth) !== null
                      ? `${age(data.date_of_birth)} years old`
                      : 'Age not recorded'}
                    {data.mentor_name ? ` · Mentor ${data.mentor_name}` : ' · No mentor yet'}
                    {canEditProfile && data.photo_url ? (
                      <>
                        {' · '}
                        <button
                          type="button"
                          onClick={photo.remove}
                          disabled={photo.busy}
                          className="underline-offset-2 hover:underline"
                        >
                          Remove photo
                        </button>
                      </>
                    ) : null}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {user.role === 'parent' && data.status === 'active' ? (
                  <Button leadingIcon={RiPlayLine} onClick={() => navigate(`/learn/${data.id}`)}>
                    Start learning
                  </Button>
                ) : null}
                {canEditProfile ? (
                  <Button
                    variant="secondary"
                    leadingIcon={RiPencilLine}
                    onClick={() => setModal('edit')}
                  >
                    Edit profile
                  </Button>
                ) : null}
                {user.role === 'parent' && data.status === 'active' ? (
                  <ExportButton
                    path={`/reports/children/${data.id}/progress`}
                    label="Learning report (PDF)"
                    icon={RiFilePdf2Line}
                    size="medium"
                  />
                ) : null}
                {user.role === 'parent' ? (
                  <Button
                    variant="secondary"
                    leadingIcon={RiLockLine}
                    onClick={() => setModal('pin')}
                  >
                    {data.has_pin ? 'Change PIN' : 'Set PIN'}
                  </Button>
                ) : null}
                {user.role === 'admin' ? (
                  <Button variant="secondary" onClick={() => setModal('mentor')}>
                    {data.mentor_id ? 'Change mentor' : 'Assign mentor'}
                  </Button>
                ) : null}
                {canEditProfile && data.status !== 'archived' ? (
                  <Button variant="secondary" onClick={() => setModal('remove')}>
                    {user.role === 'parent' ? 'Remove child' : 'Delete'}
                  </Button>
                ) : null}
              </div>
            </header>
            <div className="grid grid-cols-1 items-start gap-2.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
              <div className="flex min-w-0 flex-col gap-2.5">
                <Panel title="Profile">
                  <dl className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                    <Detail label="Date of birth">{formatDate(data.date_of_birth)}</Detail>
                    {user.role !== 'parent' ? (
                      <Detail label="Parent">
                        {data.parent_name}
                        <span className="block text-body-2-regular text-text-tertiary">
                          {data.parent_email}
                        </span>
                      </Detail>
                    ) : null}
                    <Detail label="Mentor">{data.mentor_name ?? 'Not assigned'}</Detail>
                    {data.consent_at ? (
                      <Detail label="Parent consent">Given {formatDate(data.consent_at)}</Detail>
                    ) : null}
                    <Detail label="Enrolled">{formatDate(data.created_at)}</Detail>
                  </dl>
                  <div className="mt-3 flex flex-col gap-1.5 border-t border-[var(--line)] pt-3">
                    <span className="text-caption-1-medium text-text-tertiary">
                      Sensory settings in the learning app
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(SENSORY_LABELS).map(([key, labels]) => (
                        <Chip key={key} variant="caption" color="blue">
                          {labels[data.sensory_settings[key]] ?? `${titleCase(key)} not set`}
                        </Chip>
                      ))}
                    </div>
                  </div>
                </Panel>
                <Panel
                  title="Assigned lessons"
                  actions={
                    canAssignLessons ? (
                      <Button variant="secondary" size="small" onClick={() => setModal('lessons')}>
                        Change
                      </Button>
                    ) : null
                  }
                >
                  {data.assigned_lessons.length ? (
                    <ol className="flex flex-col gap-1.5">
                      {[...data.assigned_lessons]
                        .sort((a, b) => titleFor(a).localeCompare(titleFor(b)))
                        .slice((lessonPage - 1) * LESSON_PAGE, lessonPage * LESSON_PAGE)
                        .map((slug, index) => (
                          <li key={slug} className="flex items-center gap-3">
                            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-caption-1-semibold text-accent-700">
                              {(lessonPage - 1) * LESSON_PAGE + index + 1}
                            </span>
                            {lessonFor(slug) ? (
                              <Link
                                to={`/lessons/${lessonFor(slug).id}`}
                                className="flex min-w-0 flex-1 items-center justify-between gap-2 text-body-regular text-text-primary hover:text-accent-700"
                              >
                                <span className="min-w-0 truncate">{titleFor(slug)}</span>
                                <GameTag
                                  player={lessonFor(slug).player}
                                  tag={lessonFor(slug).tag}
                                />
                              </Link>
                            ) : (
                              <span className="text-body-regular text-text-primary">
                                {titleFor(slug)}
                              </span>
                            )}
                            {lessonFor(slug)?.player === 'cards' &&
                            user.role === 'parent' &&
                            data.status === 'active' ? (
                              <ExportButton
                                path={`/reports/children/${data.id}/lessons/${lessonFor(slug).id}/cards`}
                                label={`Print ${titleFor(slug)}`}
                                icon={RiPrinterLine}
                                iconOnly
                              />
                            ) : null}
                          </li>
                        ))}
                    </ol>
                  ) : null}
                  {data.assigned_lessons.length ? (
                    <ListFooter
                      data={pageOfList(data.assigned_lessons, lessonPage, LESSON_PAGE)}
                      page={lessonPage}
                      onPage={setLessonPage}
                      noun="lessons"
                    />
                  ) : (
                    <EmptyState
                      icon={RiBookOpenLine}
                      title="No lessons assigned"
                      description={
                        canAssignLessons
                          ? 'Choose lessons for this child.'
                          : data.mentor_name
                            ? 'Their mentor will choose lessons soon.'
                            : 'Our team will choose a mentor, who picks the lessons.'
                      }
                    />
                  )}
                </Panel>
              </div>
              <div className="flex min-w-0 flex-col gap-2.5">
                <RemarksPanel childId={data.id} />
                <ChildAssessmentsPanel childId={data.id} />
              </div>
            </div>
            {modal === 'edit' ? (
              <ChildFormModal
                isOpen
                onOpenChange={() => setModal(null)}
                child={data}
                onSaved={saved('Profile updated')}
              />
            ) : null}
            {modal === 'pin' ? (
              <PinModal
                isOpen
                onOpenChange={() => setModal(null)}
                child={data}
                onSaved={saved('PIN saved')}
              />
            ) : null}
            {modal === 'mentor' ? (
              <MentorModal
                isOpen
                onOpenChange={() => setModal(null)}
                child={data}
                onSaved={saved('Mentor updated')}
              />
            ) : null}
            {modal === 'lessons' ? (
              <LessonsModal
                isOpen
                onOpenChange={() => setModal(null)}
                child={data}
                onSaved={saved('Lessons updated')}
              />
            ) : null}
            <ConfirmDialog
              isOpen={modal === 'remove'}
              onOpenChange={() => setModal(null)}
              title={`${removeVerb} ${data.display_name}?`}
              message={
                user.role === 'parent'
                  ? 'You and their mentor will no longer see this child, their games or their notes. Our team can bring them back if you change your mind. To delete everything for good, ask us to erase your account.'
                  : 'The child is hidden from mentors and the parent. It moves to Backup, where an admin can restore it. Their games and notes go with them.'
              }
              confirmLabel={`${removeVerb} child`}
              onConfirm={async () => {
                await api(`/children/${data.id}`, { method: 'DELETE' })
                notify(
                  user.role === 'parent'
                    ? `${data.display_name} was removed`
                    : `${data.display_name} was moved to Backup`
                )
                navigate('/children')
              }}
            />
          </>
        ) : null}
      </DataState>
    </>
  )
}
