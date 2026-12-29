import { createHash, createHmac } from 'node:crypto'
import { PUBLIC_KEY, PUBLIC_PREFIX, SIGNABLE_KEY, SIGNATURE_ALGORITHM } from '../constants/index.js'

export const signableKey = (key) => typeof key === 'string' && SIGNABLE_KEY.test(key)

export const publicKey = (key) => signableKey(key) && PUBLIC_KEY.test(key)

export const publicUrl = (endpoint, bucket, key) =>
  new URL(`/${bucket}/${key}`, endpoint).toString()

export const publicVoicesPolicy = (bucket) =>
  JSON.stringify({
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: { AWS: ['*'] },
        Action: ['s3:GetObject'],
        Resource: [`arn:aws:s3:::${bucket}/${PUBLIC_PREFIX}*`]
      }
    ]
  })

const hmac = (key, text) => createHmac('sha256', key).update(text).digest()
export const sha256Hex = (data) => createHash('sha256').update(data).digest('hex')

export function createPutRequest(
  { endpoint, region, accessKeyId, secretAccessKey, bucket },
  now = new Date(),
  { key = '', query = '', body = '', headers: extra = {} } = {}
) {
  const url = new URL(`/${bucket}${key && `/${key}`}${query && `?${query}`}`, endpoint)
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '')
  const day = stamp.slice(0, 8)
  const scope = `${day}/${region}/s3/aws4_request`
  const headers = {
    ...extra,
    host: url.host,
    'x-amz-content-sha256': sha256Hex(body),
    'x-amz-date': stamp
  }
  const names = Object.keys(headers).sort()
  const canonical = [
    'PUT',
    url.pathname,
    query ? `${query}=` : '',
    ...names.map((name) => `${name}:${headers[name]}`),
    '',
    names.join(';'),
    headers['x-amz-content-sha256']
  ].join('\n')
  const toSign = [SIGNATURE_ALGORITHM, stamp, scope, sha256Hex(canonical)].join('\n')
  const signingKey = ['s3', 'aws4_request'].reduce(
    (acc, part) => hmac(acc, part),
    hmac(hmac(`AWS4${secretAccessKey}`, day), region)
  )
  const signature = createHmac('sha256', signingKey).update(toSign).digest('hex')
  const authorization = `${SIGNATURE_ALGORITHM} Credential=${accessKeyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}`
  return { url, headers: { ...headers, authorization } }
}
