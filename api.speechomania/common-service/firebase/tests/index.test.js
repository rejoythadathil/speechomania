import { expect, test } from 'bun:test'
import { createAuthUser, verifyToken } from '../service/index.js'
import { isTokenProblem } from '../utils/index.js'

test('creating the same auth user twice returns the same uid', async () => {
  const email = `firebase.${crypto.randomUUID().slice(0, 8)}@test.speechomania.local`
  const first = await createAuthUser({ email, fullName: 'Test person' })
  expect(await createAuthUser({ email, fullName: 'Test person' })).toBe(first)
})

test('a made-up token is rejected', async () => {
  await expect(verifyToken('not-a-token')).rejects.toBeDefined()
})

test('only real token problems count as a bad token, not a failure to fetch the keys', async () => {
  const bad = await verifyToken('not-a-token').catch((error) => error)
  expect(isTokenProblem(bad)).toBe(true)
  expect(isTokenProblem({ code: 'auth/id-token-expired', message: '' })).toBe(true)
  expect(
    isTokenProblem({
      code: 'auth/argument-error',
      message: 'Error fetching public keys for Google certs: getaddrinfo ENOTFOUND'
    })
  ).toBe(false)
  expect(isTokenProblem(new TypeError('fetch failed'))).toBe(false)
})
