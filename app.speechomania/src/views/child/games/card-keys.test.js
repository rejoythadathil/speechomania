import { describe, expect, test } from 'bun:test'
import { LESSONS } from '../../../../../api.speechomania/seeds/lessons.js'
import { keyColours } from './card-keys.js'

describe('keyColours', () => {
  test('marks single words, plurals and phrases', () => {
    expect(keyColours('I use an umbrella when it rains.', ['rain'])).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      'blue'
    ])
    expect(keyColours('This is curd rice.', ['curd rice'], ['orange'])).toEqual([
      null,
      null,
      'orange',
      'orange'
    ])
  })

  test('every flashcard highlights every one of its keys', () => {
    const misses = LESSONS.flatMap(([slug, , content]) =>
      (content.steps ?? [])
        .filter((step) => step.text && step.keys?.length)
        .filter((step) => step.keys.some((key) => !keyColours(step.text, [key]).some(Boolean)))
        .map((step) => `${slug}: ${step.text}`)
    )
    expect(misses).toEqual([])
  })
})
