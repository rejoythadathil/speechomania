import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { PUBLIC_PREFIX } from '../common-service/storage/constants/index.js'
import { media, saveFile } from '../common-service/storage/service/index.js'
import { SMALL_BITRATE } from '../common-service/voice/constants/index.js'
import { shrinkPlan } from '../common-service/voice/utils/index.js'

const apply = process.argv.includes('--apply')
const keepAt = process.argv.indexOf('--keep')
const keep = keepAt > 0 ? process.argv[keepAt + 1] : null
if (!media) {
  console.error('Usage: bun run audio:shrink [--apply] [--keep <folder>] (needs the S3_* settings)')
  process.exit(1)
}
if (apply && !keep && !process.argv.includes('--no-keep')) {
  console.error(
    'Pass --keep <folder> to save the originals first, or --no-keep if a backup exists.'
  )
  process.exit(1)
}

const work = await mkdtemp(join(tmpdir(), 'audio-shrink-'))
const original = join(work, 'original.mp3')
const output = join(work, 'small.mp3')

async function run(cmd) {
  const child = Bun.spawn(cmd, { stdout: 'pipe', stderr: 'pipe' })
  const [out, code] = await Promise.all([new Response(child.stdout).text(), child.exited])
  if (code !== 0) throw new Error(`${cmd[0]} failed: ${await new Response(child.stderr).text()}`)
  return out
}

async function probe(path) {
  const out = await run([
    'ffprobe',
    '-v',
    'error',
    '-show_entries',
    'format=duration,size',
    '-of',
    'json',
    path
  ])
  const { duration, size } = JSON.parse(out).format
  return { bitRate: (Number(size) * 8) / Number(duration), duration: Number(duration) }
}

const keys = []
let token
do {
  const page = await media.list({
    prefix: PUBLIC_PREFIX,
    maxKeys: 1000,
    continuationToken: token
  })
  for (const item of page.contents ?? []) if (item.key.endsWith('.mp3')) keys.push(item.key)
  token = page.isTruncated ? page.nextContinuationToken : undefined
} while (token)

const totals = { files: keys.length, shrunk: 0, small: 0, skipped: 0, before: 0, after: 0 }
for (const key of keys) {
  const bytes = new Uint8Array(await media.file(key).arrayBuffer())
  await Bun.write(original, bytes)
  const before = await probe(original)
  if (shrinkPlan(before.bitRate, before.duration) !== 'shrink') {
    totals.small += 1
    continue
  }
  await run([
    'ffmpeg',
    '-v',
    'error',
    '-y',
    '-i',
    original,
    '-ac',
    '1',
    '-b:a',
    String(SMALL_BITRATE),
    '-map_metadata',
    '-1',
    output
  ])
  const smaller = new Uint8Array(await Bun.file(output).arrayBuffer())
  const after = await probe(output)
  if (shrinkPlan(before.bitRate, before.duration, after.duration) !== 'shrink') {
    totals.skipped += 1
    console.log(`skipped ${key}: length ${before.duration}s -> ${after.duration}s`)
    continue
  }
  totals.shrunk += 1
  totals.before += bytes.length
  totals.after += smaller.length
  if (!apply) continue
  if (keep) {
    await mkdir(dirname(`${keep}/${key}`), { recursive: true })
    await Bun.write(`${keep}/${key}`, bytes)
  }
  await saveFile(key, smaller, 'audio/mpeg')
}

await rm(work, { recursive: true, force: true })
const mb = (value) => (value / 1048576).toFixed(1)
console.log(
  `${apply ? 'Shrank' : 'Would shrink'} ${totals.shrunk} of ${totals.files} recordings: ${mb(totals.before)} MB -> ${mb(totals.after)} MB. ${totals.small} already small, ${totals.skipped} skipped.${apply && keep ? ` Originals saved in ${keep}.` : ''}`
)
process.exit(0)
