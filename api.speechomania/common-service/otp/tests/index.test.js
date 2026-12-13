import { describe, expect, test } from 'bun:test'
import { valkey } from '../../cache/service/index.js'
import { OTP_MAX_TRIES, OTP_TTL_SECONDS } from '../constants/index.js'
import { issueOtp, verifyOtp } from '../service/index.js'
import { cleanCode, makeCode, otpKeys, sameHash } from '../utils/index.js'

const secret = 'otp'.repeat(12)
const options = { secret }
const person = () => `Parent.${crypto.randomUUID().slice(0, 8)}@Example.com`
const wrongOf = (code) => String((Number(code) + 1) % 1000000).padStart(6, '0')

describe('code rules', () => {
  test('codes are six digits, spaces are ignored, hashes compare safely', () => {
    for (let index = 0; index < 50; index += 1) expect(makeCode()).toMatch(/^\d{6}$/)
    expect(cleanCode(' 482 913 ')).toBe('482913')
    expect(sameHash('ab12', 'ab12')).toBe(true)
    expect(sameHash('ab12', 'ab13')).toBe(false)
    expect(sameHash('', '')).toBe(false)
  })

  test('store keys hide the email and differ by purpose', () => {
    const keys = otpKeys(secret, 'sign_in', 'priya@example.com')
    expect(keys.code).not.toContain('priya')
    expect(keys.code).not.toBe(otpKeys(secret, 'email_change', 'priya@example.com').code)
  })
})

describe('issuing and checking codes', () => {
  test('the right code works once, whatever the email case', async () => {
    const subject = person()
    const { code, expires_in: expiresIn } = await issueOtp({ purpose: 'sign_in', subject }, options)
    expect(expiresIn).toBe(OTP_TTL_SECONDS)
    const keys = otpKeys(secret, 'sign_in', subject.toLowerCase())
    expect(await valkey.ttl(keys.code)).toBeGreaterThan(OTP_TTL_SECONDS - 5)
    expect(await valkey.get(keys.code)).not.toBe(code)
    expect(
      await verifyOtp({ purpose: 'sign_in', subject: subject.toUpperCase(), code }, options)
    ).toBe(true)
    await expect(verifyOtp({ purpose: 'sign_in', subject, code }, options)).rejects.toThrow(
      'expired'
    )
  })

  test('a wrong code counts down the tries, then locks the code', async () => {
    const subject = person()
    const { code } = await issueOtp({ purpose: 'sign_in', subject }, options)
    const wrong = wrongOf(code)
    await expect(verifyOtp({ purpose: 'sign_in', subject, code: wrong }, options)).rejects.toThrow(
      `${OTP_MAX_TRIES - 1} tries left`
    )
    for (let index = 2; index < OTP_MAX_TRIES; index += 1)
      await verifyOtp({ purpose: 'sign_in', subject, code: wrong }, options).catch(() => null)
    await expect(verifyOtp({ purpose: 'sign_in', subject, code: wrong }, options)).rejects.toThrow(
      'Too many tries'
    )
    await expect(verifyOtp({ purpose: 'sign_in', subject, code }, options)).rejects.toThrow(
      'expired'
    )
  })

  test('a new code waits a minute, and codes for another purpose do not work', async () => {
    const subject = person()
    const { code } = await issueOtp({ purpose: 'sign_in', subject }, options)
    await expect(issueOtp({ purpose: 'sign_in', subject }, options)).rejects.toThrow(
      'ask for a new one in'
    )
    await issueOtp({ purpose: 'email_change', subject }, options)
    await expect(verifyOtp({ purpose: 'email_change', subject, code }, options)).rejects.toThrow(
      'not right'
    )
  })

  test('without a secret or with a bad purpose, nothing is issued', async () => {
    await expect(
      issueOtp({ purpose: 'sign_in', subject: person() }, { secret: '' })
    ).rejects.toThrow('not set up')
    await expect(issueOtp({ purpose: 'Sign In!', subject: person() }, options)).rejects.toThrow(
      'Not a valid code purpose'
    )
    await expect(
      verifyOtp({ purpose: 'sign_in', subject: person(), code: '123456' }, options)
    ).rejects.toThrow('expired')
  })
})
