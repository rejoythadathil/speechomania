import Joi from 'joi'

export const childParams = Joi.object({ childId: Joi.string().uuid().required() })
export const createBody = Joi.object({
  body: Joi.string().trim().min(1).max(5000).required(),
  visibility: Joi.string().valid('internal', 'shared').default('internal')
})

export const updateBody = Joi.object({
  body: Joi.string().trim().min(1).max(5000),
  visibility: Joi.string().valid('internal', 'shared')
}).min(1)
