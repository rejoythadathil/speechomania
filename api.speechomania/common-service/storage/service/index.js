import { S3Client } from 'bun'
import { config } from '../../../config/index.js'
import { BUCKET_EXISTS_STATUS, PUBLIC_HEADERS } from '../constants/index.js'
import {
  bucketNotCreated,
  fileNotSaved,
  policyNotSet,
  storageNotConfigured
} from '../exception/index.js'
import {
  createPutRequest,
  publicKey,
  publicUrl,
  publicVoicesPolicy,
  signableKey
} from '../utils/index.js'

const settings = {
  endpoint: config.S3_ENDPOINT,
  region: config.S3_REGION,
  accessKeyId: config.S3_ACCESS_KEY_ID,
  secretAccessKey: config.S3_SECRET_ACCESS_KEY,
  bucket: config.S3_MEDIA_BUCKET
}

export const mediaReady = Boolean(
  settings.endpoint && settings.accessKeyId && settings.secretAccessKey
)
export const media = mediaReady ? new S3Client(settings) : null
const signer =
  media && config.S3_PUBLIC_ENDPOINT
    ? new S3Client({ ...settings, endpoint: config.S3_PUBLIC_ENDPOINT })
    : media

export function mediaUrl(key) {
  if (!signer || !signableKey(key)) return null
  if (publicKey(key) && config.S3_CDN_URL) return new URL(key, config.S3_CDN_URL).toString()
  if (publicKey(key))
    return publicUrl(config.S3_PUBLIC_ENDPOINT || settings.endpoint, settings.bucket, key)
  return signer.presign(key, { expiresIn: config.MEDIA_URL_TTL_SECONDS })
}

export async function saveFile(key, body, type) {
  const headers = { 'content-type': type, ...(publicKey(key) ? PUBLIC_HEADERS : {}) }
  const request = createPutRequest(settings, new Date(), { key, body, headers })
  const response = await fetch(request.url, { method: 'PUT', headers: request.headers, body })
  if (!response.ok) throw fileNotSaved(key, response.status)
}

export async function deleteFolder(prefix) {
  if (!media) return
  let page
  do {
    page = await media.list({ prefix })
    await Promise.all((page.contents ?? []).map((file) => media.delete(file.key)))
  } while (page.isTruncated)
}

export async function ensureMediaBucket() {
  if (!mediaReady) throw storageNotConfigured()
  const { url, headers } = createPutRequest(settings)
  const response = await fetch(url, { method: 'PUT', headers })
  if (!response.ok && response.status !== BUCKET_EXISTS_STATUS)
    throw bucketNotCreated(settings.bucket, response.status, await response.text())
  const body = publicVoicesPolicy(settings.bucket)
  const policy = createPutRequest(settings, new Date(), { query: 'policy', body })
  const set = await fetch(policy.url, { method: 'PUT', headers: policy.headers, body })
  if (!set.ok) throw policyNotSet(settings.bucket, set.status, await set.text())
}
