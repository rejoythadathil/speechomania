import { db } from '../common-service/db/service/index.js'

const id = process.argv[2]
if (!/^[0-9a-f-]{36}$/i.test(id ?? '')) {
  console.error('Usage: bun doctor/child.js <child id>')
  process.exit(1)
}

const child = await db.children.findUnique({
  where: { id },
  select: {
    status: true,
    deleted_at: true,
    timezone: true,
    mentor_id: true,
    assigned_lessons: true,
    assigned_assessments: true
  }
})
if (!child) {
  console.error('No child with that id.')
  process.exit(1)
}

const [published, assessments, attempts] = await Promise.all([
  db.lessons.findMany({
    where: { slug: { in: child.assigned_lessons }, status: 'published' },
    select: { slug: true, version: true }
  }),
  db.assessments.findMany({
    where: { id: { in: child.assigned_assessments.map((entry) => entry.assessment_id) } },
    select: { id: true, status: true }
  }),
  db.attempts.groupBy({ by: ['status'], where: { child_id: id }, _count: { _all: true } })
])
const live = new Map(published.map((lesson) => [lesson.slug, lesson.version]))

console.log(
  `status ${child.status}${child.deleted_at ? ' (in Backup)' : ''}, zone ${child.timezone}`
)
console.log(`mentor ${child.mentor_id ?? 'none'}`)
console.log(`\nlessons (${child.assigned_lessons.length})`)
for (const slug of child.assigned_lessons)
  console.log(`  ${slug.padEnd(40)} ${live.has(slug) ? `v${live.get(slug)}` : 'NOT PUBLISHED'}`)
console.log(`\nassessments (${assessments.length})`)
for (const assessment of assessments) console.log(`  ${assessment.id} ${assessment.status}`)
console.log('\nattempts')
for (const row of attempts) console.log(`  ${row.status.padEnd(12)} ${row._count._all}`)
await db.$disconnect()
