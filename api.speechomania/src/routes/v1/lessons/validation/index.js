import Joi from 'joi'
import { pageQuery } from '../../../../../common-service/http/validation/index.js'
import { VOICE_STYLES } from '../../../../../common-service/voice/constants/index.js'
import {
  ART_NAME,
  CARD_COLOURS,
  CARD_LAYOUTS,
  CHECK_OPTIONS,
  CHECK_QUESTIONS,
  CHOICE_PLAYERS,
  LESSON_ACTIONS,
  LESSON_CHARACTERS,
  LESSON_LEVELS,
  LESSON_LINES,
  LESSON_PLAYERS,
  LESSON_STATUSES,
  MAX_ROUNDS,
  PICTURE_PLAYERS
} from '../constants/index.js'
import { PAIRS_PER_BOARD } from '../../../../../common-service/lesson-play/constants/index.js'

const text = Joi.string().trim().min(1).max(500)

const audio = Joi.object({
  key: Joi.string()
    .pattern(/^(?:audio|library\/voices\/[\w-]+\/[\w.-]+)\/[0-9a-f]{24}\.mp3$/)
    .required(),
  duration: Joi.number().min(0).max(600).required(),
  words: Joi.array()
    .items(
      Joi.object({
        word: Joi.string().max(100).required(),
        start: Joi.number().min(0).required(),
        end: Joi.number().min(0).required()
      })
    )
    .max(300)
    .required(),
  url: Joi.any().strip()
}).allow(null)

const line = Joi.object({ text: text.required(), audio })
const character = Joi.string().valid(...LESSON_CHARACTERS)

const art = Joi.array().items(Joi.string().pattern(ART_NAME).max(40)).min(1).max(3)

const storyStep = Joi.object({
  text: text.required(),
  art,
  image_key: Joi.string()
    .max(300)
    .pattern(/^lessons\/[a-z0-9]+(?:-[a-z0-9]+)*\/[\w-][\w.-]*$/)
    .allow(null, ''),
  image_url: Joi.any().strip(),
  audio_key: Joi.any().strip(),
  audio
})

const pickStep = storyStep
  .keys({
    choices: Joi.array().items(character).length(2).unique().required(),
    answer: character.required(),
    actor: character.required(),
    act: Joi.string()
      .valid(...LESSON_ACTIONS)
      .required(),
    praise: line.required(),
    teach: line.required()
  })
  .custom((value, helpers) => {
    if (!value.choices.includes(value.answer))
      return helpers.message('The answer must be one of the two pictures')
    if (!value.choices.includes(value.actor))
      return helpers.message('The character who acts must be one of the two pictures')
    return value
  })

const word = Joi.string().trim().min(1).max(60)
const gameStep = storyStep.keys({ praise: line, sentence: line })

const pictureStep = gameStep.keys({ word: word.required() }).or('art', 'image_key')

const choiceStep = gameStep
  .keys({
    choices: Joi.array().items(word).min(2).max(4).unique().required(),
    answer: word.required(),
    first: word,
    second: word
  })
  .custom((value, helpers) =>
    value.choices.includes(value.answer)
      ? value
      : helpers.message('The answer must be one of the choices')
  )

const compareStep = choiceStep
  .keys({ art: art.required() })
  .custom((value, helpers) =>
    value.art.length === value.choices.length
      ? value
      : helpers.message('Give one picture for each choice')
  )

const chooseStep = compareStep.keys({
  choices: Joi.array().items(word).min(2).max(6).unique().required(),
  art: Joi.array().items(Joi.string().pattern(ART_NAME).max(40)).min(2).max(6).required(),
  show: Joi.string().pattern(ART_NAME).max(40)
})

const placeStep = choiceStep.keys({ art: art.length(2).required() })

const matchStep = gameStep.keys({
  first: word.required(),
  second: word.required(),
  art: art.length(2).required()
})

const sayStep = pictureStep.keys({ teach: line.required() })

const yesNoStep = gameStep.keys({ answer: Joi.boolean().required() }).or('art', 'image_key')

const cardStep = storyStep
  .keys({
    art: art.required(),
    keys: Joi.array().items(word).max(4),
    colours: Joi.array()
      .items(Joi.string().valid(...CARD_COLOURS))
      .max(4),
    layout: Joi.string()
      .valid(...CARD_LAYOUTS)
      .default('row'),
    sizes: Joi.array().items(Joi.number().min(0.3).max(2)).max(3)
  })
  .custom((value, helpers) => {
    if (value.layout !== 'row' && value.art.length !== 2)
      return helpers.message('A placed card needs two pictures: the thing and the place')
    if (value.colours && value.colours.length > (value.keys?.length ?? 0))
      return helpers.message('Give one colour per highlighted word')
    return value
  })

const stepsFor = (player) => {
  if (player === 'cards') return cardStep
  if (player === 'pick') return pickStep
  if (player === 'yesno') return yesNoStep
  if (player === 'say') return sayStep
  if (player === 'match') return matchStep
  if (player === 'choose') return chooseStep
  if (player === 'compare') return compareStep
  if (player === 'place') return placeStep
  if (PICTURE_PLAYERS.includes(player)) return pictureStep
  if (CHOICE_PLAYERS.includes(player)) return choiceStep
  return storyStep
}

const slugRule = Joi.string()
  .trim()
  .lowercase()
  .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80)

const content = Joi.object({
  after: slugRule,
  level: Joi.string().valid(...LESSON_LEVELS),
  tag: Joi.string().trim().max(30),
  player: Joi.string()
    .valid(...LESSON_PLAYERS)
    .default('story'),
  contrast: Joi.string().trim().max(40),
  rounds: Joi.number().integer().min(1).max(MAX_ROUNDS),
  ordered: Joi.boolean(),
  labels: Joi.boolean(),
  voice: Joi.string().valid(...Object.keys(VOICE_STYLES)),
  lines: Joi.object(Object.fromEntries(LESSON_LINES.map((name) => [name, line]))),
  steps: Joi.alternatives().conditional('player', {
    switch: LESSON_PLAYERS.map((player) => ({
      is: player,
      then: Joi.array().items(stepsFor(player)).max(100).required()
    })),
    otherwise: Joi.array().items(storyStep).max(100).required()
  })
}).custom((value, helpers) => {
  if (PICTURE_PLAYERS.includes(value.player) && value.steps.length && value.steps.length < 3)
    return helpers.message('This game needs at least three pictures')
  if (value.player === 'match' && value.steps.length && value.steps.length < PAIRS_PER_BOARD)
    return helpers.message(`A memory game needs at least ${PAIRS_PER_BOARD} pairs`)
  return value
})

export const idParams = Joi.object({ id: Joi.string().uuid().required() })

export const listQuery = Joi.object({
  status: Joi.string().valid(...LESSON_STATUSES),
  level: Joi.string().valid(...LESSON_LEVELS),
  q: Joi.string().trim().max(100).allow(''),
  ...pageQuery
})

export const createBody = Joi.object({
  slug: slugRule
    .required()
    .messages({ 'string.pattern.base': 'Use lowercase letters, numbers and single hyphens' }),
  title: Joi.string().trim().min(1).max(160).required(),
  content: content.default({ steps: [] })
})

export const updateBody = Joi.object({
  title: Joi.string().trim().min(1).max(160),
  content
}).min(1)

export const pageOnly = Joi.object(pageQuery)

export const checkBody = Joi.object({
  enabled: Joi.boolean().required(),
  questions: Joi.number()
    .integer()
    .valid(...CHECK_OPTIONS)
    .default(CHECK_QUESTIONS)
})
