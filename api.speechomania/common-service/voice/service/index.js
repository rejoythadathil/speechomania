import { config } from '../../../config/index.js'
import { audit } from '../../audit/service/index.js'
import { db } from '../../db/service/index.js'
import { media, mediaUrl } from '../../storage/service/index.js'
import { ELEVENLABS_URL, GENERATED_ACTION, OUTPUT_FORMAT, settingsFor } from '../constants/index.js'
import { voiceBudgetSpent, voiceFailed, voiceNotConfigured } from '../exception/index.js'
import {
  audioBase,
  legacyAudioBase,
  creditsOf,
  estimateCredits,
  lessonLines,
  monthStart,
  wordTimings
} from '../utils/index.js'

export const voiceReady = Boolean(config.ELEVENLABS_API_KEY && media)

const voiceOf = (style) => ({
  voiceId: config.ELEVENLABS_VOICE_ID,
  model: config.ELEVENLABS_MODEL,
  style
})

export const audioKey = (text, style) => `${audioBase(text, voiceOf(style))}.mp3`

export async function storedSpeech(text, style) {
  if (!media) throw voiceNotConfigured()
  for (const base of [audioBase(text, voiceOf(style)), legacyAudioBase(text, voiceOf(style))]) {
    const timings = media.file(`${base}.json`)
    if (!(await timings.exists())) continue
    const { duration, words } = await timings.json()
    return { key: `${base}.mp3`, duration, words }
  }
  return null
}

export async function creditsUsed(now = new Date()) {
  const rows = await db.audit_logs.findMany({
    where: { action: GENERATED_ACTION, created_at: { gte: monthStart(now) } },
    select: { diff: true }
  })
  return creditsOf(rows)
}

export async function checkBudget(text, limit = config.VOICE_MONTHLY_CREDITS) {
  const needed = estimateCredits(text)
  const used = await creditsUsed()
  if (used + needed > limit) throw voiceBudgetSpent(used, limit, needed)
  return needed
}

export async function speechFor(text, style) {
  if (!voiceReady) throw voiceNotConfigured()
  const stored = await storedSpeech(text, style)
  if (stored) return { ...stored, generated: false }
  const base = audioKey(text, style).replace(/\.mp3$/, '')
  const needed = await checkBudget(text)
  const response = await fetch(
    `${ELEVENLABS_URL}/${config.ELEVENLABS_VOICE_ID}/with-timestamps?output_format=${OUTPUT_FORMAT}`,
    {
      method: 'POST',
      headers: { 'xi-api-key': config.ELEVENLABS_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: config.ELEVENLABS_MODEL,
        voice_settings: settingsFor(style)
      })
    }
  )
  if (!response.ok) throw voiceFailed(response.status, text)
  const body = await response.json()
  const alignment = body.normalized_alignment ?? body.alignment
  if (!alignment) throw voiceFailed(response.status, text)
  const result = {
    duration: alignment.character_end_times_seconds.at(-1),
    words: wordTimings(text, alignment)
  }
  await media.write(`${base}.mp3`, Buffer.from(body.audio_base64, 'base64'), { type: 'audio/mpeg' })
  await media.write(
    `${base}.json`,
    JSON.stringify({
      ...result,
      text,
      voice: config.ELEVENLABS_VOICE_ID,
      model: config.ELEVENLABS_MODEL,
      settings: settingsFor(style),
      recorded_at: new Date().toISOString()
    }),
    { type: 'application/json' }
  )
  await audit(db, {
    action: GENERATED_ACTION,
    entityType: 'voice',
    entityId: base,
    diff: {
      credits: Number(response.headers.get('character-cost')) || needed,
      characters: text.length
    }
  })
  return { key: `${base}.mp3`, ...result, generated: true }
}

export function signAudio(content) {
  for (const line of lessonLines(content)) {
    if (line?.audio?.key) line.audio.url = mediaUrl(line.audio.key)
  }
  for (const step of content.steps ?? []) {
    if (step.image_key) step.image_url = mediaUrl(step.image_key)
  }
  return content
}
