import { ensureMediaBucket, media, saveFile } from '../common-service/storage/service/index.js'
import { config } from '../config/index.js'

const MOVES = [
  ['library/voices/', 'asset/voices/'],
  ['catalog/lessons/', 'asset/lessons/'],
  ['children/', 'asset/children/']
]
if (!media) {
  console.error('Usage: bun run media:move (needs the S3_* settings in .env)')
  process.exit(1)
}
if (config.APP_ENV === 'local') await ensureMediaBucket()

async function keysIn(prefix) {
  const keys = []
  let token
  do {
    const page = await media.list({ prefix, maxKeys: 1000, continuationToken: token })
    keys.push(...(page.contents ?? []).map((item) => item.key))
    token = page.isTruncated ? page.nextContinuationToken : undefined
  } while (token)
  return keys
}

for (const [from, to] of MOVES) {
  const present = new Set(await keysIn(to))
  const names = (await keysIn(from)).filter((key) => !present.has(key.replace(from, to)))
  for (let start = 0; start < names.length; start += 20)
    await Promise.all(
      names.slice(start, start + 20).map(async (key) => {
        const file = media.file(key)
        const { type } = await file.stat()
        await saveFile(key.replace(from, to), Buffer.from(await file.arrayBuffer()), type)
      })
    )
  console.log(`${from} -> ${to}: ${names.length} files copied, ${present.size} already there`)
}
process.exit(0)
