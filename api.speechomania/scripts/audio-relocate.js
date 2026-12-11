import { audit } from '../common-service/audit/service/index.js'
import { db, serial } from '../common-service/db/service/index.js'
import { MEDIA_README } from '../common-service/storage/constants/index.js'
import { media } from '../common-service/storage/service/index.js'
import { UNKNOWN_VOICE } from '../common-service/voice/constants/index.js'
import { relocateContent, relocationPlan } from '../common-service/voice/utils/index.js'
import { config } from '../config/index.js'

const apply = process.argv.includes('--apply')
if (!media) {
  console.error('Usage: bun run audio:relocate [--apply] (needs the S3_* settings in .env)')
  process.exit(1)
}

const voice = { voiceId: config.ELEVENLABS_VOICE_ID, model: config.ELEVENLABS_MODEL }
const TABLES = [
  { model: 'lessons', field: 'content', entity: 'lesson' },
  { model: 'assessments', field: 'items', entity: 'assessment' }
]

const files = new Map()
const rows = []
for (const table of TABLES) {
  const found = await db[table.model].findMany({ select: { id: true, [table.field]: true } })
  for (const row of found) {
    const moves = relocationPlan(row[table.field], voice)
    if (!moves.size) continue
    rows.push({ ...table, id: row.id })
    for (const [from, move] of moves) files.set(from, move)
  }
}
const unknown = [...files.values()].filter((move) => move.voice === UNKNOWN_VOICE).length
console.log(
  `${files.size} recordings in ${rows.length} rows to move${unknown ? ` (${unknown} under library/voices/unknown)` : ''}`
)

if (!apply) {
  console.log('Dry run. Run with --apply to copy the files and update the rows.')
  process.exit(0)
}

let copied = 0
const missing = []
for (const [from, move] of files) {
  const source = media.file(from)
  if (!(await media.file(move.to).exists())) {
    if (!(await source.exists())) {
      missing.push(from)
      continue
    }
    await media.write(move.to, await source.arrayBuffer(), { type: 'audio/mpeg' })
    copied += 1
  }
  const sidecar = move.to.replace(/\.mp3$/, '.json')
  if (await media.file(sidecar).exists()) continue
  const old = media.file(from.replace(/\.mp3$/, '.json'))
  const timings = (await old.exists()) ? await old.json() : {}
  const stat = await source.stat().catch(() => null)
  await media.write(
    sidecar,
    JSON.stringify({
      ...timings,
      text: move.text,
      voice: move.voice,
      model: move.model,
      recorded_at: stat?.lastModified ? new Date(stat.lastModified).toISOString() : null
    }),
    { type: 'application/json' }
  )
}
if (missing.length) {
  missing.forEach((key) => console.error(`missing    ${key}`))
  console.error(`${missing.length} files missing; no rows were changed`)
  process.exit(1)
}

let updated = 0
let skipped = 0
for (const row of rows) {
  await serial(async (tx) => {
    const current = await tx[row.model].findUnique({
      where: { id: row.id },
      select: { [row.field]: true }
    })
    const moves = relocationPlan(current[row.field], voice)
    if (!moves.size) return
    if ([...moves.keys()].some((key) => !files.has(key))) {
      skipped += 1
      return
    }
    await tx[row.model].update({
      where: { id: row.id },
      data: { [row.field]: relocateContent(current[row.field], moves) }
    })
    await audit(tx, {
      action: `${row.entity}.media_moved`,
      entityType: row.entity,
      entityId: row.id,
      diff: { moved: moves.size }
    })
    updated += 1
  })
}
await media.write('README.txt', MEDIA_README, { type: 'text/plain' })
console.log(
  `${copied} files copied, ${updated} rows updated${skipped ? `, ${skipped} rows changed meanwhile, run again` : ''}`
)
await db.$disconnect()
process.exit(0)
