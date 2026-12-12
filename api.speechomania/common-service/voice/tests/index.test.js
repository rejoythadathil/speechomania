import { describe, expect, test } from 'bun:test'
import { config } from '../../../config/index.js'
import { db } from '../../db/service/index.js'
import { media } from '../../storage/service/index.js'
import {
  audioKey,
  checkBudget,
  creditsUsed,
  speechFor,
  storedSpeech,
  voiceReady
} from '../service/index.js'
import {
  audioBase,
  audioHash,
  legacyAudioBase,
  relocateContent,
  relocationPlan,
  creditsOf,
  estimateCredits,
  lessonLines,
  monthStart,
  shrinkPlan,
  wordTimings
} from '../utils/index.js'

const alignment = (text, step = 0.1) => ({
  characters: [...text],
  character_start_times_seconds: [...text].map((_, index) => index * step),
  character_end_times_seconds: [...text].map((_, index) => (index + 1) * step)
})

describe('voice utils', () => {
  test('word timings follow the characters and keep the displayed words', () => {
    const words = wordTimings('Who can’t swim?', alignment('Who can’t swim?'))
    expect(words.map((word) => word.word)).toEqual(['Who', 'can’t', 'swim?'])
    expect(words[1].start).toBeCloseTo(0.4)
    expect(words[1].end).toBeCloseTo(0.9)
  })

  test('timings are dropped when the words do not line up', () => {
    expect(wordTimings('Who can swim?', alignment('Who can'))).toEqual([])
  })

  test('the audio name depends on voice, model and text', () => {
    const base = audioBase('Hello', { voiceId: 'v', model: 'm' })
    expect(base).toMatch(/^library\/voices\/v\/m\/[0-9a-f]{24}$/)
    expect(legacyAudioBase('Hello', { voiceId: 'v', model: 'm' })).toBe(
      `audio/${audioHash('Hello', { voiceId: 'v', model: 'm' })}`
    )
    expect(audioBase('Hello', { voiceId: 'v', model: 'm' })).toBe(base)
    expect(audioBase('Hello!', { voiceId: 'v', model: 'm' })).not.toBe(base)
    expect(audioBase('Hello', { voiceId: 'w', model: 'm' })).not.toBe(base)
  })

  test('a lesson voice style gets its own key and the default keeps the old one', () => {
    const base = audioBase('Hello', { voiceId: 'v', model: 'm' })
    expect(audioBase('Hello', { voiceId: 'v', model: 'm', style: 'unknown' })).toBe(base)
    expect(audioBase('Hello', { voiceId: 'v', model: 'm', style: 'lively' })).not.toBe(base)
  })

  test('old recordings are planned into the library by voice and model', () => {
    const voice = { voiceId: 'v', model: 'm' }
    const plain = `audio/${audioHash('Hello', voice)}.mp3`
    const lively = `audio/${audioHash('Well done', { ...voice, style: 'lively' })}.mp3`
    const other = `audio/${audioHash('Bye', { voiceId: 'old', model: 'm' })}.mp3`
    const content = {
      lines: { intro: { text: 'Hello', audio: { key: plain } } },
      steps: [
        {
          text: 'Well done',
          audio: { key: lively },
          praise: { text: 'Hello', audio: { key: plain } }
        },
        { text: 'Bye', audio: { key: other } },
        { text: 'New', audio: { key: `library/voices/v/m/${'a'.repeat(24)}.mp3` } }
      ]
    }
    const moves = relocationPlan(content, voice)
    expect(moves.size).toBe(3)
    expect(moves.get(plain)).toMatchObject({
      to: `library/voices/v/m/${audioHash('Hello', voice)}.mp3`,
      text: 'Hello',
      voice: 'v'
    })
    expect(moves.get(lively).to).toStartWith('library/voices/v/m/')
    expect(moves.get(other).to).toStartWith('library/voices/unknown/unknown/')
    const moved = relocateContent(content, moves)
    expect(moved.steps[0].praise.audio.key).toBe(moves.get(plain).to)
    expect(moved.steps[2].audio.key).toBe(content.steps[2].audio.key)
    expect(relocationPlan(moved, voice).size).toBe(0)
  })

  test('every spoken line of a lesson is collected', () => {
    const content = {
      lines: { intro: { text: 'a' } },
      steps: [{ text: 'b', praise: { text: 'c' }, teach: { text: 'd' } }, { text: 'e' }]
    }
    expect(lessonLines(content).map((line) => line.text)).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})

describe('smaller recordings', () => {
  test('only files above 72 kbps are re-encoded, and only if their length holds', () => {
    expect(shrinkPlan(132000, 2.04)).toBe('shrink')
    expect(shrinkPlan(64000, 2.04)).toBe('small already')
    expect(shrinkPlan(Number.NaN, 2.04)).toBe('small already')
    expect(shrinkPlan(132000, 2.04, 2.07)).toBe('shrink')
    expect(shrinkPlan(132000, 2.04, 2.2)).toBe('length changed')
  })
})

describe('voice budget', () => {
  test('estimates round up at half a credit a character and months start in UTC', () => {
    expect(estimateCredits('This is a shirt.')).toBe(8)
    expect(monthStart(new Date('2026-11-28T23:00:00Z')).toISOString()).toBe(
      '2026-11-01T00:00:00.000Z'
    )
    expect(creditsOf([{ diff: { credits: 6 } }, { diff: {} }, { diff: { credits: 10 } }])).toBe(16)
  })

  test('the monthly cap defaults to 25,000 credits', () => {
    expect(config.VOICE_MONTHLY_CREDITS).toBeLessThanOrEqual(25000)
  })

  test('credits used count only this month', async () => {
    const before = await creditsUsed()
    await Promise.all([
      db.audit_logs.create({
        data: {
          action: 'voice.generated',
          entity_type: 'voice',
          entity_id: 'test',
          diff: { credits: 7 }
        }
      }),
      db.audit_logs.create({
        data: {
          action: 'voice.generated',
          entity_type: 'voice',
          entity_id: 'test',
          diff: { credits: 900 },
          created_at: new Date(Date.now() - 40 * 86400000)
        }
      })
    ])
    expect(await creditsUsed()).toBe(before + 7)
  })

  test('a line that would pass the cap is refused before any request', async () => {
    const used = await creditsUsed()
    await expect(checkBudget('This is a shirt.', used + 8)).resolves.toBe(8)
    await expect(checkBudget('This is a shirt.', used + 7)).rejects.toThrow(/budget/)
    await expect(checkBudget('This is a shirt.', used + 7)).rejects.toMatchObject({ status: 429 })
  })
})

describe.if(voiceReady)('speechFor', () => {
  test('a line already in storage is reused without calling ElevenLabs', async () => {
    const text = `Test line ${crypto.randomUUID()}`
    const key = audioKey(text)
    const base = key.replace(/\.mp3$/, '')
    await media.write(key, 'mp3')
    await media.write(`${base}.json`, JSON.stringify({ duration: 1, words: [] }))
    expect(await speechFor(text)).toEqual({ key, duration: 1, words: [], generated: false })
    await media.delete(key)
    await media.delete(`${base}.json`)
  })

  test('storedSpeech finds a stored recording and never generates a missing one', async () => {
    const text = `Test line ${crypto.randomUUID()}`
    const key = audioKey(text)
    const base = key.replace(/\.mp3$/, '')
    expect(await storedSpeech(text)).toBeNull()
    await media.write(key, 'mp3')
    await media.write(`${base}.json`, JSON.stringify({ duration: 2, words: [] }))
    expect(await storedSpeech(text)).toEqual({ key, duration: 2, words: [] })
    await media.delete(key)
    await media.delete(`${base}.json`)
  })
})
