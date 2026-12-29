export const storageNotConfigured = () =>
  new Error('S3 is not configured: set S3_ENDPOINT, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY')

export const bucketNotCreated = (bucket, status, detail) =>
  new Error(`Could not create bucket ${bucket}: ${status} ${detail}`)

export const policyNotSet = (bucket, status, detail) =>
  new Error(`Could not let anyone read the recorded voices in ${bucket}: ${status} ${detail}`)

export const fileNotSaved = (key, status) => new Error(`Could not save ${key}: ${status}`)
