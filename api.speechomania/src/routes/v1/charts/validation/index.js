import Joi from 'joi'
import { ALL_LEVELS } from '../../../../../common-service/rollup/constants/index.js'
import { LESSON_LEVELS } from '../../lessons/constants/index.js'
import { CHART_COLOURS, CHART_ROLES, MAX_PERIOD_WEEKS, SOURCES } from '../constants/index.js'

export const chartParams = Joi.object({
  key: Joi.string()
    .pattern(/^[a-z0-9_]+$/)
    .max(60)
    .required()
})

const period = Joi.number().integer().min(1).max(MAX_PERIOD_WEEKS)

export const chartConfig = Joi.object({
  key: Joi.string().required(),
  title: Joi.string().required(),
  description: Joi.string().allow(null, ''),
  source: Joi.string()
    .valid(...SOURCES)
    .required(),
  roles: Joi.array()
    .items(Joi.string().valid(...CHART_ROLES))
    .min(1)
    .required(),
  series: Joi.array()
    .items(
      Joi.object({
        key: Joi.string().required(),
        label: Joi.string().required(),
        color: Joi.string().valid(...CHART_COLOURS),
        chart: Joi.boolean().default(true)
      })
    )
    .min(1)
    .required(),
  filters: Joi.object({
    period: Joi.object({
      options: Joi.array().items(period).min(1).required(),
      default: period.required()
    }).required(),
    level: Joi.object({
      default: Joi.string()
        .valid(ALL_LEVELS, ...LESSON_LEVELS)
        .required()
    }),
    mentor: Joi.object({
      roles: Joi.array()
        .items(Joi.string().valid(...CHART_ROLES))
        .required()
    })
  }).required(),
  cache_seconds: Joi.number().integer().min(0).max(3600).required(),
  metadata: Joi.object({
    headline: Joi.object({ value: Joi.string().required(), text: Joi.string().required() }),
    detail: Joi.string(),
    unit: Joi.string().required(),
    height: Joi.number().integer().min(80).max(600).default(200)
  })
    .unknown()
    .required()
}).unknown()

export function chartQuery(config, role) {
  const { filters } = config
  return Joi.object({
    period: Joi.number()
      .integer()
      .valid(...filters.period.options)
      .default(filters.period.default),
    ...(filters.level
      ? {
          level: Joi.string()
            .valid(ALL_LEVELS, ...LESSON_LEVELS)
            .default(filters.level.default)
        }
      : {}),
    ...(filters.mentor?.roles.includes(role) ? { mentor: Joi.string().guid() } : {})
  })
}
