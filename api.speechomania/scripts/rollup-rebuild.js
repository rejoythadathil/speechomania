import { db } from '../common-service/db/service/index.js'
import { rebuildRollup } from '../common-service/rollup/service/index.js'

const ifEmpty = process.argv.includes('--if-empty')
if (ifEmpty && (await db.play_weeks.count({ take: 1 }))) {
  console.log('The dashboard rollup already has rows; nothing to rebuild.')
} else {
  const started = performance.now()
  const rows = await rebuildRollup()
  console.log(
    `Rebuilt the dashboard rollup: ${rows} rows in ${Math.round(performance.now() - started)} ms.`
  )
}
await db.$disconnect()
