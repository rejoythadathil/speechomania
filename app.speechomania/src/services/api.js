import { auth } from './firebase.js'

export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message)
    this.status = status
    this.details = details
  }
}

let lastCall = Date.now()
let sessionEnded = () => null

export const lastApiCall = () => lastCall

export function onSessionEnd(handler) {
  sessionEnded = handler
}

const TIMEOUT_MS = 30000
const DOWNLOAD_TIMEOUT_MS = 120000

const OFFLINE = 'We could not reach the server. Check your connection and try again.'

async function tokenOrFailure() {
  try {
    return await auth.currentUser?.getIdToken()
  } catch (error) {
    if (error.code === 'auth/network-request-failed') throw new ApiError(0, OFFLINE)
    const ended = new ApiError(401, 'Your session has expired. Sign in again.', [
      { field: 'session', message: 'expired' }
    ])
    sessionEnded(ended)
    throw ended
  }
}

async function request(path, { method = 'GET', body, query, timeoutMs = TIMEOUT_MS } = {}) {
  const url = new URL(`${import.meta.env.VITE_API_URL}/v1${path}`, window.location.origin)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value)
  }
  const token = await tokenOrFailure()
  const headers = { 'content-type': 'application/json' }
  if (token) headers.authorization = `Bearer ${token}`
  lastCall = Date.now()
  try {
    return await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    })
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new ApiError(0, 'The server is taking too long. Try again in a moment.')
    }
    throw new ApiError(0, OFFLINE)
  }
}

async function failure(response) {
  const data = await response.json().catch(() => null)
  const error = new ApiError(
    response.status,
    data?.error?.message ?? 'Something went wrong. Try again.',
    data?.error?.details ?? []
  )
  if (['session', 'account'].includes(error.details[0]?.field)) sessionEnded(error)
  return error
}

export async function api(path, options) {
  const response = await request(path, options)
  if (response.status === 204) return null
  if (!response.ok) throw await failure(response)
  return response.json().catch(() => null)
}

export async function download(path, options) {
  const response = await request(path, { timeoutMs: DOWNLOAD_TIMEOUT_MS, ...options })
  if (!response.ok) throw await failure(response)
  const fileName =
    response.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'download'
  const link = document.createElement('a')
  link.href = URL.createObjectURL(await response.blob())
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  return fileName
}

const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export function fieldErrors(error) {
  return Object.fromEntries(
    (error?.details ?? []).map((detail) => [detail.field.split('.')[0], sentence(detail.message)])
  )
}
