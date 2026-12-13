import { HttpError } from '../../http/exception/index.js'

export const otpNotConfigured = () => new HttpError(503, 'Codes are not set up on this server')

export const otpTooSoon = (seconds) =>
  new HttpError(429, `A code was just sent. You can ask for a new one in ${seconds} seconds.`)

export const otpExpired = () => new HttpError(400, 'That code has expired. Ask for a new one.')

export const otpWrong = (left) =>
  new HttpError(400, `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.`)

export const otpLocked = () => new HttpError(429, 'Too many tries. Ask for a new code.')

export const badOtpPurpose = (purpose) => new Error(`Not a valid code purpose: ${purpose}`)
