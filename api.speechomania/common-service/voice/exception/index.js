import { HttpError } from '../../http/exception/index.js'

export const voiceNotConfigured = () =>
  new HttpError(503, 'Voice is not configured: set ELEVENLABS_API_KEY and the S3 settings')

export const voiceFailed = (status, text) =>
  new HttpError(
    503,
    `The voice service is not answering right now (ElevenLabs returned ${status} for "${text}"). Lines recorded so far are saved and reused; try again later.`
  )

export const voiceBudgetSpent = (used, limit, needed) =>
  new HttpError(
    429,
    `Voice budget for this month is spent: ${used} of ${limit} credits used, this line needs about ${needed}. Lines recorded so far are saved and reused.`
  )
