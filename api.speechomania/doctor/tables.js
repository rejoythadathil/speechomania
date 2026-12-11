import { db } from '../common-service/db/service/index.js'

const MODELS = [
  'users',
  'children',
  'lessons',
  'attempts',
  'assessments',
  'remarks',
  'change_requests',
  'audit_logs',
  'play_weeks',
  'dashboard_charts'
]

const counts = await Promise.all(MODELS.map((model) => db[model].count()))
for (const [index, model] of MODELS.entries())
  console.log(`${model.padEnd(18)} ${String(counts[index]).padStart(8)}`)

const [plays, rolled] = await Promise.all([
  db.attempts.count({ where: { status: 'completed', lesson_id: { not: null } } }),
  db.play_weeks.aggregate({ where: { level: 'all' }, _sum: { plays: true } })
])
const kept = rolled._sum.plays ?? 0
console.log(
  `\nrollup ${kept === plays ? 'matches' : 'DIFFERS from'} completed lesson plays (${kept} vs ${plays})`
)
await db.$disconnect()
