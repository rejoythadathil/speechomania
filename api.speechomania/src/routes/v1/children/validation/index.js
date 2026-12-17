import Joi from 'joi'
import { pageQuery } from '../../../../../common-service/http/validation/index.js'
import { CHILD_STATUSES, LATEST_UTC_OFFSET_MS, PHOTO_MAX_BYTES } from '../constants/index.js'

const sensorySettings = Joi.object({
  motion: Joi.string().valid('normal', 'reduced'),
  sound: Joi.string().valid('normal', 'quiet', 'off'),
  colour: Joi.string().valid('normal', 'low')
})
const timezone = Joi.string()
  .max(64)
  .custom((value, helpers) => {
    try {
      return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone
    } catch {
      return helpers.error('any.invalid')
    }
  })
  .messages({ 'any.invalid': 'Choose a time zone from the list' })
const dateOfBirth = Joi.date()
  .iso()
  .custom((value, helpers) =>
    value.getTime() > Date.now() + LATEST_UTC_OFFSET_MS
      ? helpers.error('date.max', { limit: 'today' })
      : value
  )
  .raw()
  .allow(null)
const slug = Joi.string()
  .trim()
  .lowercase()
  .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80)

export const listQuery = Joi.object({
  status: Joi.string().valid(...CHILD_STATUSES),
  mentor_id: Joi.string().uuid(),
  parent_id: Joi.string().uuid(),
  unassigned: Joi.boolean(),
  q: Joi.string().trim().max(100).allow(''),
  ...pageQuery
})

export const createBody = Joi.object({
  parent_id: Joi.string().uuid(),
  display_name: Joi.string().trim().min(1).max(80).required(),
  date_of_birth: dateOfBirth,
  timezone,
  sensory_settings: sensorySettings.default({ motion: 'reduced', sound: 'normal', colour: 'low' }),
  consent_given: Joi.boolean()
    .valid(true)
    .required()
    .messages({ 'any.only': 'Parental consent is required' })
})

export const updateBody = Joi.object({
  display_name: Joi.string().trim().min(1).max(80),
  date_of_birth: dateOfBirth,
  timezone,
  sensory_settings: sensorySettings,
  status: Joi.string().valid(...CHILD_STATUSES),
  pin: Joi.string()
    .pattern(/^\d{4}$/)
    .allow(null)
    .messages({ 'string.pattern.base': 'Use 4 digits' })
}).min(1)

export const mentorBody = Joi.object({ mentor_id: Joi.string().uuid().allow(null).required() })

export const lessonsBody = Joi.object({
  slugs: Joi.array().items(slug).unique().max(200).required()
})

export const photoBody = Joi.object({
  image_base64: Joi.string()
    .base64()
    .max(Math.ceil(PHOTO_MAX_BYTES / 3) * 4)
    .required()
    .messages({ 'string.max': 'Choose a smaller photo' })
})
