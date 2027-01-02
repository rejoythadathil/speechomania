const local = (url) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)
if (
  process.env.APP_ENV !== 'local' ||
  !local(process.env.DATABASE_URL) ||
  !local(process.env.DATABASE_OWNER_URL) ||
  !local(process.env.VALKEY_URL) ||
  !local('http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST)
)
  throw new Error('Use the local test stack for bench:writes')

process.env.TEST_DB_NAME = 'speechomania_writes'
await import('../test/setup.js')
const { db } = await import('../common-service/db/service/index.js')
const { call, googleUser, makePublishedLesson, makeUser } = await import('../test/helpers.js')

let unexpected = 0
async function measure(name, rows, width, expected, run) {
  const times = []
  const statuses = {}
  let next = 0
  await Promise.all(
    Array.from({ length: width }, async () => {
      while (next < rows.length) {
        const row = rows[next++]
        const start = performance.now()
        const { status } = await run(row)
        times.push(performance.now() - start)
        if (status !== expected) unexpected += 1
        statuses[status] = (statuses[status] ?? 0) + 1
      }
    })
  )
  times.sort((a, b) => a - b)
  console.log(
    name,
    JSON.stringify(statuses),
    'p95 ms',
    times[Math.ceil(times.length * 0.95) - 1]?.toFixed(1)
  )
}

const lesson = await makePublishedLesson(await makeUser('admin'))
const parents = []
for (let i = 0; i < 25; i++)
  parents.push(...(await Promise.all(Array.from({ length: 20 }, () => googleUser()))))
async function signup(parent) {
  const response = await call(parent, 'POST', '/signup', {
    child_name: 'Benchmark',
    consent_given: true
  })
  parent.child = response.body.child?.id
  return response
}
await measure('signup', parents, 10, 201, signup)
const failed = parents.filter((parent) => !parent.child)
if (failed.length) await measure('signup recovery', failed, 1, 201, signup)
if (parents.some((parent) => !parent.child)) throw new Error('Incomplete signup fixtures')
await measure('start', parents, 50, 201, async (parent) => {
  const response = await call(parent, 'POST', `/learning/children/${parent.child}/attempts`, {
    lesson_id: lesson.id
  })
  parent.attempt = response.body.id
  return response
})
const events = Array.from({ length: 15 }, (_, index) => ({
  step: 'play',
  index,
  correct: true,
  latency_ms: 1200
}))
const started = parents.filter((parent) => parent.attempt)
await measure('finish', started, 50, 200, (parent) =>
  call(parent, 'PATCH', `/learning/attempts/${parent.attempt}`, {
    completed: true,
    steps_completed: 15,
    events
  })
)
const completed = await db.attempts.count({
  where: { status: 'completed', id: { in: started.map((p) => p.attempt) } }
})
const audits = await db.audit_logs.count({ where: { action: 'attempt.completed' } })
const totals = await db.play_weeks.aggregate({ where: { level: 'all' }, _sum: { plays: true } })
const plays = totals._sum.plays ?? 0
console.log('completed', completed, 'of', parents.length, 'audits', audits, 'plays', plays)
if (audits !== completed || plays !== completed) throw new Error('Completion totals disagree')
await db.$disconnect()
process.exit(completed === parents.length && !unexpected ? 0 : 1)
