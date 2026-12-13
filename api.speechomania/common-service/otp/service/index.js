import { config } from '../../../config/index.js'
import { valkey } from '../../cache/service/index.js'
import {
  OTP_DIGITS,
  OTP_MAX_TRIES,
  OTP_PURPOSE,
  OTP_RESEND_SECONDS,
  OTP_TTL_SECONDS
} from '../constants/index.js'
import {
  badOtpPurpose,
  otpExpired,
  otpLocked,
  otpNotConfigured,
  otpTooSoon,
  otpWrong
} from '../exception/index.js'
import { cleanCode, codeHash, makeCode, normalSubject, otpKeys, sameHash } from '../utils/index.js'

function prepare(purpose, subject, secret) {
  if (!secret) throw otpNotConfigured()
  if (!OTP_PURPOSE.test(purpose ?? '')) throw badOtpPurpose(purpose)
  const who = normalSubject(subject)
  return { who, keys: otpKeys(secret, purpose, who) }
}

export async function issueOtp({ purpose, subject }, { secret = config.OTP_SECRET } = {}) {
  const { who, keys } = prepare(purpose, subject, secret)
  const fresh = await valkey.send('SET', [keys.sent, '1', 'EX', String(OTP_RESEND_SECONDS), 'NX'])
  if (!fresh) throw otpTooSoon(Math.max(1, await valkey.ttl(keys.sent)))
  const code = makeCode(OTP_DIGITS)
  await valkey.send('SET', [
    keys.code,
    codeHash(secret, purpose, who, code),
    'EX',
    String(OTP_TTL_SECONDS)
  ])
  await valkey.send('DEL', [keys.tries])
  return { code, expires_in: OTP_TTL_SECONDS, resend_in: OTP_RESEND_SECONDS }
}

export async function verifyOtp({ purpose, subject, code }, { secret = config.OTP_SECRET } = {}) {
  const { who, keys } = prepare(purpose, subject, secret)
  const stored = await valkey.get(keys.code)
  if (!stored) throw otpExpired()
  const tries = await valkey.incr(keys.tries)
  if (tries === 1) await valkey.expire(keys.tries, OTP_TTL_SECONDS)
  if (tries > OTP_MAX_TRIES) {
    await valkey.send('DEL', [keys.code, keys.tries])
    throw otpLocked()
  }
  if (!sameHash(stored, codeHash(secret, purpose, who, cleanCode(code)))) {
    if (tries === OTP_MAX_TRIES) {
      await valkey.send('DEL', [keys.code, keys.tries])
      throw otpLocked()
    }
    throw otpWrong(OTP_MAX_TRIES - tries)
  }
  if (!(await valkey.send('DEL', [keys.code]))) throw otpExpired()
  await valkey.send('DEL', [keys.tries])
  return true
}
