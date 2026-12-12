process.env.DB_QUERY_EVENTS = 'true'

const { db } = await import('../common-service/db/service/index.js')
const { rebuildRollup } = await import('../common-service/rollup/service/index.js')
const { call, makeUser, publishFixture } = await import('../test/helpers.js')

const SIZE = Number(process.argv[2] ?? 500)
const PLAYS = 10
const REMARKS = 3
const RUNS = Number(process.argv[3] ?? 200)
const DAY = 86_400_000

let queries = 0
db.$on('query', () => {
  queries += 1
})

const pick = (list, index) => list[index % list.length]
const daysAgo = (days) => new Date(Date.now() - days * DAY)

async function lessonFor(admin, index) {
  const { body } = await call(admin, 'POST', '/lessons', {
    slug: `bench-${index}-${crypto.randomUUID().slice(0, 6)}`,
    title: `Bench lesson ${index}`,
    content: {
      player: 'yesno',
      lines: { retry: { text: 'Look again.' }, yes: { text: 'Yes!' } },
      steps: Array.from({ length: 6 }, (_, step) => ({
        text: `Is this ${step}?`,
        art: ['dog'],
        answer: step % 2 === 0
      }))
    }
  })
  return publishFixture(admin, body.id)
}

async function addChildren(count, { parents, mentors, lessons, assessmentId }) {
  const slugs = lessons.map((lesson) => lesson.slug)
  const start = await db.children.count()
  await db.children.createMany({
    data: Array.from({ length: count }, (_, index) => ({
      parent_id: pick(parents, start + index),
      mentor_id: (start + index) % 25 === 0 ? null : pick(mentors, start + index).id,
      display_name: `Bench child ${start + index}`,
      consent_version: 'v2',
      assigned_lessons: slugs,
      assigned_assessments: assessmentId
        ? [{ assessment_id: assessmentId, due_on: null, assigned_by: null, assigned_at: null }]
        : []
    }))
  })
  const children = await db.children.findMany({
    where: { display_name: { startsWith: 'Bench child' } },
    select: { id: true, mentor_id: true },
    orderBy: { created_at: 'asc' },
    skip: start
  })
  await db.attempts.createMany({
    data: children.flatMap((child, index) =>
      Array.from({ length: PLAYS }, (_, play) => {
        const when = daysAgo((index * 7 + play * 9) % 84)
        return {
          child_id: child.id,
          lesson_id: pick(lessons, index + play).id,
          status: 'completed',
          steps_total: 6,
          steps_completed: 6,
          stars: (index + play) % 6,
          started_at: when,
          completed_at: when
        }
      })
    )
  })
  await db.remarks.createMany({
    data: children
      .filter((child) => child.mentor_id)
      .flatMap((child, index) =>
        Array.from({ length: REMARKS }, (_, remark) => ({
          child_id: child.id,
          author_id: child.mentor_id,
          body: 'Bench remark',
          created_at: daysAgo((index + remark * 11) % 40)
        }))
      )
  })
}

async function measure(label, user, path, query) {
  queries = 0
  const first = await call(user, 'GET', path, undefined, query)
  if (first.status !== 200)
    throw new Error(`${label}: ${first.status} ${JSON.stringify(first.body)}`)
  const perCall = queries
  const times = []
  for (let run = 0; run < RUNS; run += 1) {
    const started = performance.now()
    await call(user, 'GET', path, undefined, query)
    times.push(performance.now() - started)
  }
  times.sort((a, b) => a - b)
  const at = (share) => times[Math.min(times.length - 1, Math.floor(times.length * share))]
  return { label, queries: perCall, p50: at(0.5).toFixed(1), p95: at(0.95).toFixed(1) }
}

const admin = await makeUser('admin')
const mentors = await Promise.all(Array.from({ length: 5 }, () => makeUser('mentor')))
const parent = await makeUser('parent')
const others = await db.users.createManyAndReturn({
  data: Array.from({ length: 50 }, (_, index) => ({
    email: `bench.parent.${index}.${crypto.randomUUID().slice(0, 6)}@test.speechomania.local`,
    full_name: `Bench parent ${index}`,
    role: 'parent',
    status: 'active'
  })),
  select: { id: true }
})
const lessons = []
for (let index = 0; index < 6; index += 1) lessons.push(await lessonFor(admin, index))
const assessment = await call(admin, 'POST', '/assessments', {
  title: 'Bench check-in',
  items: lessons.slice(0, 3).map((lesson) => ({ lesson_id: lesson.id, step_index: 0 }))
})
await call(admin, 'POST', `/assessments/${assessment.body.id}/publish`)
const own = await call(parent, 'POST', '/children', {
  display_name: 'Bench own',
  consent_given: true
})
await db.children.update({
  where: { id: own.body.id },
  data: { mentor_id: mentors[0].id, assigned_lessons: lessons.map((lesson) => lesson.slug) }
})

const setup = {
  parents: others.map((row) => row.id),
  mentors,
  lessons,
  assessmentId: assessment.body.id
}

const results = []
for (const size of [SIZE, SIZE * 2]) {
  const have = await db.children.count({ where: { display_name: { startsWith: 'Bench child' } } })
  await addChildren(size - have, setup)
  await rebuildRollup()
  const attempts = await db.attempts.count()
  const rows = [
    await measure('/dashboard/badges admin', admin, '/dashboard/badges'),
    await measure('/dashboard/badges mentor', mentors[1], '/dashboard/badges'),
    await measure('/dashboard admin', admin, '/dashboard'),
    await measure('/dashboard mentor', mentors[1], '/dashboard'),
    await measure('/learning/children/:id', parent, `/learning/children/${own.body.id}`),
    await measure('/lessons', admin, '/lessons', { page_size: 20 }),
    await measure('/showcase', parent, '/showcase'),
    await measure('/assessments/:id/summary', admin, `/assessments/${assessment.body.id}/summary`)
  ]
  results.push({ size, attempts, rows })
}

const [small, large] = results
console.log(
  `\nBench: ${small.size} -> ${large.size} children, ${small.attempts} -> ${large.attempts} attempts, ${RUNS} calls each\n`
)
console.log(
  'endpoint'.padEnd(30) +
    'queries'.padStart(14) +
    'p50 ms'.padStart(16) +
    'p95 ms'.padStart(16) +
    '  grows?'
)
small.rows.forEach((row, index) => {
  const other = large.rows[index]
  console.log(
    row.label.padEnd(30) +
      `${row.queries} -> ${other.queries}`.padStart(14) +
      `${row.p50} -> ${other.p50}`.padStart(16) +
      `${row.p95} -> ${other.p95}`.padStart(16) +
      (other.queries > row.queries ? '  queries' : '') +
      (Number(other.p95) > Number(row.p95) * 1.5 ? '  time' : '')
  )
})
await db.$disconnect()
process.exit(0)
