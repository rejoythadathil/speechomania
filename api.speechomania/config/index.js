import Joi from 'joi'

const schema = Joi.object({
  APP_ENV: Joi.string().valid('local', 'prod').required(),
  PORT: Joi.number().port().default(4000),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),
  DATABASE_POOL_MAX: Joi.number().integer().min(1).default(10),
  DB_QUERY_EVENTS: Joi.boolean().default(false),
  VALKEY_URL: Joi.string()
    .uri({ scheme: ['redis', 'rediss'] })
    .required(),
  FIREBASE_PROJECT_ID: Joi.string().required(),
  FIREBASE_AUTH_EMULATOR_HOST: Joi.string(),
  CORS_ORIGINS: Joi.string().required(),
  TRUST_PROXY: Joi.boolean().default(false),
  RATE_LIMIT_PER_MINUTE: Joi.number().integer().min(1).default(300),
  SESSION_IDLE_MINUTES: Joi.number().integer().min(5).max(1440).default(30),
  SESSION_MAX_HOURS: Joi.number().integer().min(1).max(720).default(12),
  ADMIN_SESSION_MAX_HOURS: Joi.number().integer().min(1).max(720).default(8),
  PUBLIC_RATE_LIMIT_PER_MINUTE: Joi.number().integer().min(1).default(20),
  SHOWCASE_CACHE_SECONDS: Joi.number().integer().min(0).default(60),
  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'silent')
    .default('info'),
  S3_ENDPOINT: Joi.string().uri({ scheme: ['http', 'https'] }),
  S3_PUBLIC_ENDPOINT: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .allow(''),
  S3_REGION: Joi.string().default('us-east-1'),
  S3_ACCESS_KEY_ID: Joi.string(),
  S3_SECRET_ACCESS_KEY: Joi.string(),
  S3_MEDIA_BUCKET: Joi.string().default('speechomania-local-media'),
  MEDIA_URL_TTL_SECONDS: Joi.number().integer().min(60).max(86400).default(3600),
  ELEVENLABS_API_KEY: Joi.string().allow(''),
  ELEVENLABS_VOICE_ID: Joi.string().default('cgSgspJ2msm6clMCkdW9'),
  ELEVENLABS_MODEL: Joi.string().default('eleven_multilingual_v2'),
  VOICE_MONTHLY_CREDITS: Joi.number().integer().min(0).default(25000),
  SMTP_URL: Joi.string()
    .uri({ scheme: ['smtp', 'smtps'] })
    .allow(''),
  SMTP_USER: Joi.string().allow(''),
  SMTP_PASSWORD: Joi.string().allow(''),
  SMTP_FROM: Joi.string().email().allow('')
}).unknown(true)

export function loadConfig(env) {
  const { value, error } = schema.validate(env, { abortEarly: false, convert: true })
  if (error) throw new Error(`Configuration error: ${error.message}`)
  const isDemoProject = value.FIREBASE_PROJECT_ID.startsWith('demo-')
  if (value.APP_ENV === 'prod' && (value.FIREBASE_AUTH_EMULATOR_HOST || isDemoProject)) {
    throw new Error(
      'Configuration error: APP_ENV=prod cannot use the Firebase emulator or a demo- project'
    )
  }
  if (value.APP_ENV === 'local' && (!value.FIREBASE_AUTH_EMULATOR_HOST || !isDemoProject)) {
    throw new Error(
      'Configuration error: APP_ENV=local must use the Firebase emulator and a demo- project'
    )
  }
  return Object.freeze({
    ...value,
    corsOrigins: value.CORS_ORIGINS.split(',').map((o) => o.trim())
  })
}

export const config = loadConfig(process.env)
