# storage

The bucket (`S3_MEDIA_BUCKET`) that holds every file the app serves. In prod it is a DigitalOcean Space with a CDN in front (`S3_CDN_URL`); browsers read from it directly, never through our server. Locally it is RustFS on `S3_ENDPOINT` (no CDN). The database stores only each file's path, and only the database says whether something is deleted: files never move.

| File | Exports |
|---|---|
| `service/index.js` | `media` (S3 client, or `null` when S3 is not configured), `mediaReady`, `mediaUrl(key)` (a voice gets a plain, unchanging URL on the CDN, or on the bucket without one; any other file under `asset/` gets a signed GET URL valid for `MEDIA_URL_TTL_SECONDS`; anything else gives `null`), `saveFile(key, body, type)` (every write goes through it: voices are saved open to everyone and cacheable for a year, everything else private), `deleteFolder(prefix)` (deletes every file under a prefix; only a family's erasure uses it), `ensureMediaBucket()` (local setup: creates the bucket and sets the read rule for voices) |
| `utils/index.js` | `createPutRequest(settings, now, { key, query, body, headers })`: a SigV4-signed `PUT` of a file, a bucket or its `?policy`; `signableKey(key)`, `publicKey(key)`, `publicUrl(endpoint, bucket, key)`, `publicVoicesPolicy(bucket)` |
| `constants/index.js` | signature algorithm, the "bucket already exists" status, `SIGNABLE_KEY` (`asset/` folders only, so backups can never be signed), the public folder and its headers, `LESSONS_FOLDER`, `CHILDREN_FOLDER` |
| `exception/index.js` | `storageNotConfigured()`, `bucketNotCreated(bucket, status, detail)`, `policyNotSet(bucket, status, detail)`, `fileNotSaved(key, status)` |

`saveFile` signs its own request because Bun's client can't send `Cache-Control`, and a Space only honours the public setting as a signed header. RustFS ignores that header, so locally `ensureMediaBucket` sets a bucket policy.

Tests: `tests/index.test.js` (signing is deterministic; with S3 configured, private files need a signed URL and voices are open and cacheable).

## Layout
```
asset/voices/<voice id>/<model>/<hash>.mp3    one recorded line
asset/voices/<voice id>/<model>/<hash>.json   its text, voice, model, settings, timings, recorded_at
asset/lessons/<slug>.json                     written on publish: title, version, level, every line and its file
asset/children/<child id>/photo-<hash>.jpg    private
backup/database/                              database backups, written by the server only
original-pictures/                            full-size generated pictures
system/builds/{api,app}/                      replaced builds, kept 15 days
```
