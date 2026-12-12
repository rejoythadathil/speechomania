import { createHash } from 'node:crypto'
import {
  AUDIO_FOLDER,
  CREDITS_PER_CHARACTER,
  LEGACY_KEY,
  LIBRARY_FOLDER,
  MAX_LENGTH_CHANGE,
  SHRINK_ABOVE,
  UNKNOWN_VOICE,
  VOICE_STYLES,
  settingsFor
} from '../constants/index.js'

export const audioHash = (text, { voiceId, model, style }) =>
  createHash('sha256')
    .update(JSON.stringify([voiceId, model, settingsFor(style), text]))
    .digest('hex')
    .slice(0, 24)

export const audioBase = (text, voice) =>
  `${LIBRARY_FOLDER}/${voice.voiceId}/${voice.model}/${audioHash(text, voice)}`

export const legacyAudioBase = (text, voice) => `${AUDIO_FOLDER}/${audioHash(text, voice)}`

const STYLES = [undefined, ...Object.keys(VOICE_STYLES)]

export function relocationPlan(value, { voiceId, model }) {
  const moves = new Map()
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!node || typeof node !== 'object') return
    const hash = typeof node.text === 'string' && LEGACY_KEY.exec(node.audio?.key ?? '')?.[1]
    if (hash && !moves.has(node.audio.key)) {
      const known = STYLES.some((style) => audioHash(node.text, { voiceId, model, style }) === hash)
      const [voice, folder] = known ? [voiceId, model] : [UNKNOWN_VOICE, UNKNOWN_VOICE]
      moves.set(node.audio.key, {
        to: `${LIBRARY_FOLDER}/${voice}/${folder}/${hash}.mp3`,
        text: node.text,
        voice,
        model: folder
      })
    }
    Object.values(node).forEach(walk)
  }
  walk(value)
  return moves
}

export const relocateContent = (value, moves) =>
  JSON.parse(
    JSON.stringify(value, (_, item) =>
      typeof item === 'string' && moves.has(item) ? moves.get(item).to : item
    )
  )

export function wordTimings(text, alignment) {
  const words = []
  let current = ''
  let start = 0
  let end = 0
  alignment.characters.forEach((char, index) => {
    if (/\s/.test(char)) {
      if (current) words.push({ word: current, start, end })
      current = ''
      return
    }
    if (!current) start = alignment.character_start_times_seconds[index]
    current += char
    end = alignment.character_end_times_seconds[index]
  })
  if (current) words.push({ word: current, start, end })
  const shown = text.trim().split(/\s+/)
  if (words.length !== shown.length) return []
  return words.map((word, index) => ({ ...word, word: shown[index] }))
}

export function lessonLines(content) {
  const lines = Object.values(content.lines ?? {})
  for (const step of content.steps ?? []) {
    lines.push(step)
    if (step.praise) lines.push(step.praise)
    if (step.teach) lines.push(step.teach)
    if (step.sentence) lines.push(step.sentence)
  }
  return lines
}

export const estimateCredits = (text) => Math.ceil(text.length * CREDITS_PER_CHARACTER)

export const monthStart = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))

export const creditsOf = (rows) => rows.reduce((sum, row) => sum + (row.diff?.credits ?? 0), 0)

export const shrinkPlan = (bitRate, before, after) => {
  if (!(bitRate > SHRINK_ABOVE)) return 'small already'
  if (after === undefined) return 'shrink'
  return Math.abs(after - before) <= MAX_LENGTH_CHANGE ? 'shrink' : 'length changed'
}
