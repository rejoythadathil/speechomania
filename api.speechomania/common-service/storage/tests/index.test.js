import { describe, expect, test } from 'bun:test'
import { ensureMediaBucket, media, mediaReady, mediaUrl, saveFile } from '../service/index.js'
import {
  createPutRequest,
  publicKey,
  publicUrl,
  publicVoicesPolicy,
  signableKey
} from '../utils/index.js'

const settings = {
  endpoint: 'http://127.0.0.1:7103',
  region: 'us-east-1',
  accessKeyId: 'key',
  secretAccessKey: 'secret',
  bucket: 'media'
}

describe('bucket signing', () => {
  test('signs a path-style PUT for the bucket, the same way for the same moment', () => {
    const now = new Date('2026-10-29T10:00:00Z')
    const first = createPutRequest(settings, now)
    expect(first.url.toString()).toBe('http://127.0.0.1:7103/media')
    expect(first.headers['x-amz-date']).toBe('20261029T100000Z')
    expect(first.headers.authorization).toStartWith(
      'AWS4-HMAC-SHA256 Credential=key/20261029/us-east-1/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature='
    )
    expect(createPutRequest(settings, now).headers.authorization).toBe(first.headers.authorization)
    expect(
      createPutRequest({ ...settings, secretAccessKey: 'other' }, now).headers.authorization
    ).not.toBe(first.headers.authorization)
  })

  test('URLs are signed for the public address when one is set', () => {
    const sign = (env) =>
      Bun.spawnSync({
        cmd: [
          'bun',
          '-e',
          "const { mediaUrl } = await import('./common-service/storage/service/index.js'); console.log(mediaUrl('asset/children/0123456789abcdef01234567.mp3'))"
        ],
        env: {
          ...process.env,
          S3_ENDPOINT: 'http://storage.internal:9000',
          S3_ACCESS_KEY_ID: 'key',
          S3_SECRET_ACCESS_KEY: 'secret',
          ...env
        }
      })
        .stdout.toString()
        .trim()
    expect(sign({ S3_PUBLIC_ENDPOINT: 'https://media.example.test' })).toStartWith(
      'https://media.example.test/'
    )
    expect(sign({ S3_PUBLIC_ENDPOINT: '' })).toStartWith('http://storage.internal:9000/')
  })

  test('voices come from the CDN when one is set; photos never do', () => {
    const urls = Bun.spawnSync({
      cmd: [
        'bun',
        '-e',
        "const { mediaUrl } = await import('./common-service/storage/service/index.js'); console.log(mediaUrl('asset/voices/v/m/a.mp3')); console.log(mediaUrl('asset/children/c1/photo-a.jpg'))"
      ],
      env: {
        ...process.env,
        S3_ENDPOINT: 'http://storage.internal:9000',
        S3_PUBLIC_ENDPOINT: '',
        S3_ACCESS_KEY_ID: 'key',
        S3_SECRET_ACCESS_KEY: 'secret',
        S3_CDN_URL: 'https://cdn.example.test'
      }
    })
      .stdout.toString()
      .trim()
      .split('\n')
    expect(urls[0]).toBe('https://cdn.example.test/asset/voices/v/m/a.mp3')
    expect(urls[1]).toStartWith('http://storage.internal:9000/')
    expect(urls[1]).toContain('X-Amz-Signature=')
  })

  test('no key gives no URL', () => {
    expect(mediaUrl(null)).toBeNull()
  })

  test('only files under asset/ can be signed', () => {
    expect(signableKey('asset/children/c1/photo-0123.jpg')).toBe(true)
    expect(signableKey('asset/pictures/red-apple.webp')).toBe(true)
    expect(
      signableKey(
        'asset/voices/cgSgspJ2msm6clMCkdW9/eleven_multilingual_v2/0123456789abcdef01234567.mp3'
      )
    ).toBe(true)
    expect(signableKey('asset/../backup/database/x')).toBe(false)
    expect(signableKey('pg-dump/latest.sql')).toBe(false)
    expect(signableKey('asset/voices/../../backup/x')).toBe(false)
    expect(signableKey('original-pictures/x.png')).toBe(false)
    expect(signableKey('/asset/voices/x.mp3')).toBe(false)
    expect(signableKey(null)).toBe(false)
    expect(mediaUrl('pg-dump/latest.sql')).toBeNull()
  })
})

describe.if(mediaReady)('media bucket', () => {
  test('bucket creation is repeatable and signed URLs serve the file', async () => {
    await ensureMediaBucket()
    await ensureMediaBucket()
    const key = `asset/children/test-${crypto.randomUUID()}.txt`
    await saveFile(key, 'hello', 'text/plain')
    expect((await fetch(mediaUrl(key).split('?')[0])).status).toBe(403)
    const response = await fetch(mediaUrl(key))
    expect(await response.text()).toBe('hello')
    await media.delete(key)
  })

  test('a saved voice is open to everyone and may be cached for a year', async () => {
    await ensureMediaBucket()
    const key = `asset/voices/test/${crypto.randomUUID()}.mp3`
    await saveFile(key, Buffer.from('mp3'), 'audio/mpeg')
    const response = await fetch(mediaUrl(key))
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('audio/mpeg')
    expect(response.headers.get('cache-control')).toContain('max-age=31536000')
    await media.delete(key)
  })
})

describe('public recorded voices', () => {
  const voice = 'asset/voices/abc/eleven_multilingual_v2/0123456789abcdef01234567.mp3'

  test('only recorded voice lines are public; photos and lesson files stay signed', () => {
    expect(publicKey(voice)).toBe(true)
    expect(publicKey(voice.replace('.mp3', '.json'))).toBe(true)
    expect(publicKey('asset/children/c1/photo-0123.jpg')).toBe(false)
    expect(publicKey('asset/lessons/colours.json')).toBe(false)
    expect(publicKey('asset/voices/../secret.txt')).toBe(false)
  })

  test('a public URL is the same every time and carries no signature', () => {
    const url = publicUrl('https://speechomania.com', 'media', voice)
    expect(url).toBe(`https://speechomania.com/media/${voice}`)
    expect(publicUrl('https://speechomania.com', 'media', voice)).toBe(url)
  })

  test('the bucket policy lets anyone read only the voices folder', () => {
    const policy = JSON.parse(publicVoicesPolicy('media'))
    expect(policy.Statement).toEqual([
      {
        Effect: 'Allow',
        Principal: { AWS: ['*'] },
        Action: ['s3:GetObject'],
        Resource: ['arn:aws:s3:::media/asset/voices/*']
      }
    ])
  })

  test('signed bucket requests can carry a query and a body', () => {
    const now = new Date('2026-10-29T10:00:00Z')
    const plain = createPutRequest(settings, now)
    const policy = createPutRequest(settings, now, { query: 'policy', body: '{}' })
    expect(policy.url.toString()).toBe('http://127.0.0.1:7103/media?policy')
    expect(policy.headers['x-amz-content-sha256']).not.toBe(plain.headers['x-amz-content-sha256'])
    expect(policy.headers.authorization).not.toBe(plain.headers.authorization)
  })
})
