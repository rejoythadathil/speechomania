export const SIGNATURE_ALGORITHM = 'AWS4-HMAC-SHA256'

export const BUCKET_EXISTS_STATUS = 409

export const SIGNABLE_KEY =
  /^asset\/(?:voices|lessons|pictures|children)\/(?:[\w-]+\/)*[\w-][\w.-]*$/

export const PUBLIC_PREFIX = 'asset/voices/'

export const PUBLIC_KEY = /^asset\/voices\//

export const PUBLIC_HEADERS = {
  'cache-control': 'public, max-age=31536000, immutable',
  'x-amz-acl': 'public-read'
}

export const LESSONS_FOLDER = 'asset/lessons'

export const CHILDREN_FOLDER = 'asset/children'
