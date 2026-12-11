import { db } from '../common-service/db/service/index.js'

const demo = { metadata: { path: ['demo'], equals: true } }
const ids = (rows) => rows.map((row) => row.id)

export async function removeDemo(client = db) {
  const users = ids(await client.users.findMany({ where: demo, select: { id: true } }))
  const children = ids(await client.children.findMany({ where: demo, select: { id: true } }))
  const assessments = ids(await client.assessments.findMany({ where: demo, select: { id: true } }))
  const actors = new Set(
    (
      await client.audit_logs.findMany({
        where: { actor_id: { in: users } },
        select: { actor_id: true },
        distinct: ['actor_id']
      })
    ).map((row) => row.actor_id)
  )
  const kept = users.filter((id) => actors.has(id))
  const now = new Date()
  const removed = await client.$transaction([
    client.attempts.deleteMany({
      where: { OR: [demo, { child_id: { in: children } }, { assessment_id: { in: assessments } }] }
    }),
    client.remarks.deleteMany({
      where: { OR: [demo, { child_id: { in: children } }, { author_id: { in: users } }] }
    }),
    client.change_requests.deleteMany({ where: { OR: [demo, { requested_by: { in: users } }] } }),
    client.children.updateMany({ where: { mentor_id: { in: users } }, data: { mentor_id: null } }),
    client.children.deleteMany({ where: { id: { in: children } } }),
    client.assessments.deleteMany({ where: { id: { in: assessments } } }),
    client.users.deleteMany({ where: { id: { in: users.filter((id) => !actors.has(id)) } } }),
    ...kept.map((id) =>
      client.users.update({
        where: { id },
        data: {
          firebase_uid: null,
          email: `erased-${id}@erased.invalid`,
          full_name: 'Demo account',
          phone: null,
          status: 'disabled',
          metadata: { demo_removed_at: now.toISOString() },
          deleted_at: now,
          updated_at: now
        }
      })
    )
  ])
  const [attempts, remarks, requests, , kids, tests, people] = removed.map((r) => r.count)
  return {
    users: people + kept.length,
    children: kids,
    assessments: tests,
    attempts,
    remarks,
    requests
  }
}

if (import.meta.main) {
  const counts = await removeDemo()
  console.log(
    `Removed ${counts.users} demo users, ${counts.children} children, ${counts.assessments} assessments, ${counts.attempts} attempts, ${counts.remarks} remarks and ${counts.requests} change requests. Demo users named in the audit log are kept as erased accounts, and the audit log is kept. Lessons are kept.`
  )
  await db.$disconnect()
}
