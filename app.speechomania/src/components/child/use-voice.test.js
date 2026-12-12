import { describe, expect, test } from 'bun:test'
import { audioUrls, deviceVoice } from './use-voice.js'

const voice = (name, lang) => ({ name, lang })

describe('deviceVoice', () => {
  test('prefers an American female voice', () => {
    const voices = [
      voice('Rishi', 'en-IN'),
      voice('Alex', 'en-US'),
      voice('Samantha', 'en-US'),
      voice('Daniel', 'en-GB')
    ]
    expect(deviceVoice(voices).name).toBe('Samantha')
  })

  test('falls back to any American voice, then none', () => {
    expect(deviceVoice([voice('Rishi', 'en-IN'), voice('Fred', 'en_US')]).name).toBe('Fred')
    expect(deviceVoice([voice('Rishi', 'en-IN')])).toBeNull()
  })
})

describe('audioUrls', () => {
  test('finds every recorded line in a page, once, and nothing else', () => {
    const line = (name) => ({
      key: `library/voices/v/m/${name}.mp3`,
      url: `https://x.test/${name}.mp3`
    })
    const page = {
      step_data: {
        text: 'Feed me running!',
        audio: line('a'),
        then: { text: 'Yup!', audio: line('b') }
      },
      steps: [{ audio: line('a') }, { image_url: 'https://x.test/p.png' }],
      lines: { retry: { text: 'Look again.', audio: { url: 'https://x.test/c.mp3?X-Amz-Date=1' } } }
    }
    expect([...audioUrls([page, { step: 'break' }])]).toEqual([
      'https://x.test/a.mp3',
      'https://x.test/b.mp3',
      'https://x.test/c.mp3?X-Amz-Date=1'
    ])
  })
})
