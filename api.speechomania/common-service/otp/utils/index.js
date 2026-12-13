import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { OTP_DIGITS, OTP_PREFIX } from '../constants/index.js'

export const makeCode = (digits = OTP_DIGITS) =>
  String(randomInt(0, 10 ** digits)).padStart(digits, '0')

export const normalSubject = (subject) => String(subject).trim().toLowerCase()

export const cleanCode = (code) => String(code ?? '').replace(/\s+/g, '')

const hmac = (secret, text) => createHmac('sha256', secret).update(text).digest('hex')

export const codeHash = (secret, purpose, subject, code) =>
  hmac(secret, `${purpose}:${subject}:${code}`)

export function otpKeys(secret, purpose, subject) {
  const id = hmac(secret, `${purpose}:${subject}`).slice(0, 32)
  const base = `${OTP_PREFIX}:${purpose}:${id}`
  return { code: `${base}:code`, tries: `${base}:tries`, sent: `${base}:sent` }
}

export function sameHash(a, b) {
  const left = Buffer.from(a ?? '', 'hex')
  const right = Buffer.from(b ?? '', 'hex')
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right)
}
