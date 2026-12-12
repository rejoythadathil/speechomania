import Joi from 'joi'
import { pageQuery } from '../../../../../common-service/http/validation/index.js'
import { REQUEST_STATUSES } from '../constants/index.js'

export const idParams = Joi.object({ id: Joi.string().uuid().required() })

export const listQuery = Joi.object({
  status: Joi.string().valid(...REQUEST_STATUSES),
  ...pageQuery
})

export const createBody = Joi.object({
  lesson_id: Joi.string().uuid().required(),
  reason: Joi.string().trim().max(2000).allow('').default(''),
  proposed_change: Joi.object({
    summary: Joi.string().trim().min(1).max(4000).required(),
    step_index: Joi.number().integer().min(0)
  }).required()
})

export const reviewBody = Joi.object({
  decision: Joi.string().valid('approve', 'reject').required(),
  review_note: Joi.when('decision', {
    is: 'reject',
    then: Joi.string().trim().min(1).max(2000).required().messages({
      'any.required': 'Add a note explaining the rejection',
      'string.empty': 'Add a note explaining the rejection'
    }),
    otherwise: Joi.string().trim().max(2000).allow('')
  })
})
