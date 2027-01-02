import {
  RiBookOpenLine,
  RiChat3Line,
  RiEditBoxLine,
  RiGamepadLine,
  RiUserHeartLine,
  RiUserUnfollowLine
} from '@remixicon/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Avatar } from '@/components/base/avatar/avatar'
import { Button } from '@/components/base/buttons/button'
import { ConfiguredCharts } from '@/components/shared/charts/configured-chart.jsx'
import { StackedBars } from '@/components/shared/charts/stacked-bars.jsx'
import { DataState } from '@/components/shared/data-state.jsx'
import { EmptyState } from '@/components/shared/empty-state.jsx'
import { KpiTile } from '@/components/shared/kpi-tile.jsx'
import { PageHeader } from '@/components/shared/page-header.jsx'
import { ListFooter } from '@/components/shared/list-footer.jsx'
import { Panel } from '@/components/shared/panel.jsx'
import { RouterButton } from '@/components/shared/router-button.jsx'
import { StatStrip } from '@/components/shared/stat-card.jsx'
import { UserAvatar } from '@/components/shared/user-avatar.jsx'
import { useAuth } from '@/hooks/use-auth.jsx'
import { useResource } from '@/hooks/use-resource.js'
import { age, initials } from '@/utils/format'

const REASON = {
  no_mentor: { icon: RiUserUnfollowLine, text: () => 'No mentor' },
  no_recent_remark: { icon: RiChat3Line, text: (days) => `No remark for ${days} days` },
  never_remarked: { icon: RiChat3Line, text: (days) => `No remark in ${days} days since joining` },
  no_lessons: { icon: RiBookOpenLine, text: () => 'No lessons assigned' }
}

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function Kpis({ data, role }) {
  const k = data.kpis
  const admin = role === 'admin'
  return (
    <StatStrip className="grid-cols-1 sm:grid-cols-2 md:grid-cols-2 xl:grid-cols-4 [&>*:last-child]:col-span-1">
      {admin ? (
        <KpiTile
          label="Learning this week"
          icon={RiGamepadLine}
          value={k.learning_this_week}
          note={`of ${k.children} children finished a game`}
          to="/children"
        />
      ) : (
        <KpiTile
          label="My children"
          icon={RiUserHeartLine}
          value={k.children}
          note={`${data.follow_up_total} need follow-up`}
          to="/children"
        />
      )}
      {admin ? (
        <KpiTile
          label="Waiting for a mentor"
          icon={RiUserUnfollowLine}
          value={k.waiting_for_mentor}
          note="Lessons can't start until a mentor is assigned"
          tone="danger"
          status="Blocks lessons"
          to="/children?unassigned=1"
        />
      ) : (
        <KpiTile
          label="No lessons assigned"
          icon={RiBookOpenLine}
          value={k.no_lessons}
          note="Assign lessons from the child's page"
          tone="danger"
          status="Blocks learning"
        />
      )}
      <KpiTile
        label="Need a note"
        icon={RiChat3Line}
        value={k.needs_remark}
        note={`No remark in the last ${data.stale_days} days`}
        tone="warn"
        status="Overdue"
      />
      <KpiTile
        label={admin ? 'Lesson suggestions' : 'My suggestions'}
        icon={RiEditBoxLine}
        value={k.pending_requests}
        note={admin ? 'From mentors, waiting for your answer' : 'Waiting for an admin'}
        tone="info"
        status={admin ? 'To answer' : 'Waiting'}
        to="/change-requests"
      />
    </StatStrip>
  )
}

function ReasonChip({ reason }) {
  const { icon: Icon, text } = REASON[reason.code]
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--viz-warn-soft)] px-1.5 py-0.5 text-caption-1-medium whitespace-nowrap text-text-primary">
      <Icon className="size-3.5 text-[var(--viz-warn)]" aria-hidden />
      {text(reason.days)}
    </span>
  )
}

function FollowUp() {
  const [page, setPage] = useState(1)
  const result = useResource('/dashboard/follow-up', { page, page_size: 8 })
  const followUp = result.data
  return (
    <Panel
      title="Needs follow-up"
      description={
        followUp
          ? followUp.total
            ? `${followUp.total} ${followUp.total === 1 ? 'child' : 'children'} · most urgent first`
            : 'Every child is on track'
          : undefined
      }
      actions={
        <RouterButton to="/children" variant="secondary" size="xs">
          All children
        </RouterButton>
      }
      footer={<ListFooter data={followUp} page={page} onPage={setPage} noun="children" />}
      bodyClassName="p-0"
    >
      <DataState loading={result.loading && !followUp} error={result.error} onRetry={result.reload}>
        {followUp?.items.length ? (
          <ul className="hairlines flex flex-col">
            {followUp.items.map((child) => (
              <li key={child.id}>
                <Link
                  to={`/children/${child.id}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 outline-none transition-colors hover:bg-[var(--surface-muted)] focus-visible:bg-[var(--surface-muted)]"
                >
                  <Avatar size="sm" color="blue" initials={initials(child.display_name)} />
                  <span className="flex min-w-32 flex-1 flex-col">
                    <span className="text-body-2-semibold text-text-primary">
                      {child.display_name}
                    </span>
                    <span className="truncate text-caption-1-medium text-text-tertiary">
                      {child.mentor_name ?? 'No mentor yet'}
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {child.reasons.map((reason) => (
                      <ReasonChip key={reason.code} reason={reason} />
                    ))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={RiUserHeartLine}
            title="All caught up"
            description="Children without a mentor, lessons or a recent remark show up here."
          />
        )}
      </DataState>
    </Panel>
  )
}

function CaseloadPanel({ caseload, staleDays }) {
  const series = [
    { key: 'recent', label: `Remark in last ${staleDays} days`, color: 'var(--viz-blue)' },
    { key: 'overdue', label: 'Overdue for a remark', color: 'var(--viz-warn)' }
  ]
  return (
    <Panel
      title="Mentor workload"
      description="Children per mentor, and how many are overdue for a note"
      actions={
        <RouterButton to="/people/mentor" variant="secondary" size="xs">
          Mentors
        </RouterButton>
      }
    >
      {caseload.length ? (
        <StackedBars
          rows={caseload.map((mentor) => ({
            key: mentor.id,
            label: mentor.name,
            values: { recent: mentor.recent, overdue: mentor.overdue }
          }))}
          series={series}
          unit="children"
          ariaLabel="Children per mentor, split into recently remarked and overdue"
        />
      ) : (
        <EmptyState icon={RiUserHeartLine} title="No mentors yet" />
      )}
    </Panel>
  )
}

function MyChildren() {
  const children = useResource('/children', { page_size: 6 })
  return (
    <Panel
      title="My children"
      actions={
        <RouterButton to="/children" variant="secondary" size="xs">
          View all
        </RouterButton>
      }
    >
      <DataState
        loading={children.loading && !children.data}
        error={children.error}
        onRetry={children.reload}
      >
        {children.data?.items.length ? (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {children.data.items.map((child) => (
              <li key={child.id}>
                <Link
                  to={`/children/${child.id}`}
                  className="surface surface-interactive flex items-center gap-3 p-2.5 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                  <Avatar size="md" color="blue" initials={initials(child.display_name)} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-body-2-semibold text-text-primary">
                      {child.display_name}
                    </span>
                    <span className="truncate text-caption-1-medium text-text-tertiary">
                      {age(child.date_of_birth) !== null
                        ? `${age(child.date_of_birth)} years · `
                        : ''}
                      {child.mentor_name
                        ? `Mentor: ${child.mentor_name}`
                        : `${child.assigned_lessons.length} lessons`}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={RiUserHeartLine}
            title="No children yet"
            description="Children linked to your account appear here."
          />
        )}
      </DataState>
    </Panel>
  )
}

function FamilyProgress() {
  const [page, setPage] = useState(1)
  const family = useResource('/dashboard/family', { page, page_size: 6 })
  return (
    <Panel
      title="My children"
      actions={
        <RouterButton to="/children" variant="secondary" size="xs">
          Add or manage
        </RouterButton>
      }
      footer={
        <ListFooter
          data={family.data}
          page={page}
          onPage={setPage}
          noun={family.data?.total === 1 ? 'child' : 'children'}
        />
      }
      bodyClassName="p-0"
    >
      <DataState
        loading={family.loading && !family.data}
        error={family.error}
        onRetry={family.reload}
      >
        {family.data?.items.length ? (
          <ul className="hairlines flex flex-col">
            {family.data.items.map((child) => (
              <li key={child.id} className="flex flex-col gap-3 p-4">
                <div className="flex items-center gap-3">
                  <Avatar
                    size="md"
                    color="blue"
                    src={child.photo_url ?? undefined}
                    initials={initials(child.display_name)}
                  />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-body-medium text-text-primary">
                      {child.display_name}
                    </span>
                    <span className="truncate text-caption-1-medium text-text-tertiary">
                      {age(child.date_of_birth) !== null
                        ? `${age(child.date_of_birth)} years · `
                        : ''}
                      {child.mentor_name
                        ? `Mentor: ${child.mentor_name}`
                        : `${child.lessons} lessons ready`}
                    </span>
                  </span>
                </div>
                {child.plays ? (
                  <dl className="grid grid-cols-3 gap-2">
                    {[
                      ['Games this week', child.plays_this_week],
                      ['Stars this week', child.stars_this_week],
                      ['Games so far', child.plays]
                    ].map(([label, value]) => (
                      <div key={label} className="flex flex-col">
                        <dt className="text-caption-1-medium text-text-tertiary">{label}</dt>
                        <dd className="font-display text-title-2-semibold text-text-primary tabular-nums">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-body-2-regular text-text-secondary">
                    {child.lessons
                      ? 'No games finished yet. Start with the first one together; it takes a few minutes.'
                      : 'Lessons have not been chosen yet.'}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {child.lessons ? (
                    <RouterButton to={`/learn/${child.id}`} size="small">
                      {child.plays ? 'Keep learning' : 'Start learning'}
                    </RouterButton>
                  ) : null}
                  <RouterButton to={`/children/${child.id}`} variant="secondary" size="small">
                    Notes and report
                  </RouterButton>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={RiUserHeartLine}
            title="No children yet"
            description="Add your child to open their games."
          />
        )}
      </DataState>
    </Panel>
  )
}

export function DashboardView() {
  const { user } = useAuth()
  const parent = user.role === 'parent'
  const stats = useResource(parent ? null : '/dashboard')
  const data = stats.data
  const admin = user.role === 'admin'
  return (
    <>
      <PageHeader
        eyebrow={new Intl.DateTimeFormat('en-IN', {
          weekday: 'long',
          day: 'numeric',
          month: 'long'
        }).format(new Date())}
        title={`${greeting()}, ${user.full_name.split(' ')[0]}`}
        description={
          user.role === 'parent'
            ? 'Here is how your children are doing at Speechomania.'
            : admin
              ? 'What needs you today, and how the children are learning.'
              : 'Children who need you today, then how the centre is doing.'
        }
        large
      />
      {parent ? null : (
        <>
          <DataState loading={stats.loading && !data} error={stats.error} onRetry={stats.reload}>
            {data ? <Kpis data={data} role={user.role} /> : null}
          </DataState>
          {admin ? (
            <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <ConfiguredCharts />
              {data ? <CaseloadPanel caseload={data.caseload} staleDays={data.stale_days} /> : null}
            </div>
          ) : (
            <>
              <div className="grid items-start gap-2.5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <FollowUp />
                <ConfiguredCharts />
              </div>
              <MyChildren />
            </>
          )}
        </>
      )}
      {parent ? <FamilyProgress /> : null}
    </>
  )
}
