import Joi from 'joi'
import { pageQuery } from '../../../../../common-service/http/validation/index.js'
import { ROLES, USER_STATUSES } from '../constants/index.js'
import { DELETION_STATUSES } from '../../account/constants/index.js'

const phone = Joi.string()
  .trim()
  .pattern(/^\+?[0-9 ()-]{7,20}$/)
  .allow(null, '')

export const idParams = Joi.object({ id: Joi.string().uuid().required() })

export const listQuery = Joi.object({
  role: Joi.string().valid(...ROLES),
  status: Joi.string()
    .custom((value, helpers) => {
      const statuses = [...new Set(value.split(','))]
      return statuses.every((status) => USER_STATUSES.includes(status))
        ? statuses
        : helpers.error('any.invalid')
    })
    .messages({ 'any.invalid': 'Unknown status' }),
  q: Joi.string().trim().max(100).allow(''),
  deletion: Joi.string().valid(...DELETION_STATUSES),
  ...pageQuery
})

export const createBody = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email({ tlds: { allow: false } })
    .max(254)
    .required(),
  full_name: Joi.string().trim().min(1).max(120).required(),
  phone,
  role: Joi.string()
    .valid(...ROLES)
    .required()
})

export const updateBody = Joi.object({
  full_name: Joi.string().trim().min(1).max(120),
  phone,
  status: Joi.string().valid('active', 'disabled')
}).min(1)

export const declineBody = Joi.object({
  note: Joi.string().trim().min(1).max(500).required()
})
