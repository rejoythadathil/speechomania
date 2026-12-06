import { creditsUsed, storedSpeech } from '../common-service/voice/service/index.js'
import { estimateCredits, lessonLines } from '../common-service/voice/utils/index.js'
import { config } from '../config/index.js'
import { LESSONS } from '../seeds/lessons.js'

const used = await creditsUsed()
const seen = new Set()
const rows = []
for (const [slug, , content, status] of LESSONS) {
  let credits = 0
  for (const { text } of lessonLines(content)) {
    const key = `${content.voice ?? ''}:${text}`
    if (!text || seen.has(key)) continue
    seen.add(key)
    if (!(await storedSpeech(text, content.voice))) credits += estimateCredits(text)
  }
  if (credits) rows.push({ slug, status, credits })
}
const total = rows.reduce((sum, row) => sum + row.credits, 0)
console.table(rows)
console.log(
  `This month: ${used} of ${config.VOICE_MONTHLY_CREDITS} credits used, ${config.VOICE_MONTHLY_CREDITS - used} left. Unrecorded lines need about ${total} (estimate, real cost is usually lower).`
)
process.exit(0)
