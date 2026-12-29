# storage

The private media bucket (`S3_MEDIA_BUCKET`) through Bun's S3 client. Locally it is RustFS on `S3_ENDPOINT`. In prod it is RustFS on the same VM: the API reads and writes it on the Docker network (`S3_ENDPOINT=http://speechomania-storage:9000`), and signs URLs for the browser with `S3_PUBLIC_ENDPOINT=https://<domain>`, where nginx serves `/<bucket>/` read-only. Without `S3_PUBLIC_ENDPOINT`, URLs are signed for `S3_ENDPOINT`.

| File | Exports |
|---|---|
| `service/index.js` | `media` (S3 client, or `null` when S3 is not configured), `mediaReady`, `mediaUrl(key)` (a recorded voice under `library/voices/` gets a plain, unchanging URL on the public endpoint; other keys under `audio/`, `lessons/` or `library/`, with no `..`, get a signed GET URL valid for `MEDIA_URL_TTL_SECONDS`; anything else gives `null`), `deleteFolder(prefix)` (deletes every file under a prefix; only a family's erasure uses it), `ensureMediaBucket()` (local setup: creates the bucket and sets the read rule for voices) |
| `utils/index.js` | `createBucketRequest(settings, now, { query, body })`: a SigV4-signed bucket `PUT` (create, or `?policy`); `signableKey(key)`, `publicKey(key)`, `publicUrl(endpoint, bucket, key)`, `publicVoicesPolicy(bucket)` |
| `constants/index.js` | signature algorithm, the "bucket already exists" status, `SIGNABLE_KEY` (`audio/`, `lessons/` and `library/`), `CATALOG_FOLDER`, `MEDIA_README` (the bucket's `README.txt`) |
| `exception/index.js` | `storageNotConfigured()`, `bucketNotCreated(bucket, status, detail)`, `policyNotSet(bucket, status, detail)` (the public read rule for recorded voices could not be set) |

Recorded voices are public by bucket policy so browsers can cache them (nginx sends `Cache-Control: public, max-age=31536000, immutable` on that path); everything else is signed. Prod sets the rule with `deploy.speechomania/scripts/storage-public-voices.sh`. `ensureMediaBucket` exists because Bun's client cannot create buckets; prod buckets are created by the first-setup runbook.

Tests: `tests/index.test.js` (signing is deterministic; with S3 configured, bucket creation is repeatable and signed URLs serve the file).

## Layout
```
library/voices/<voice id>/<model>/<hash>.mp3   one recorded line
library/voices/<voice id>/<model>/<hash>.json  its text, voice, model, settings, timings, recorded_at
catalog/lessons/<slug>.json                    written on publish: title, version, level, every line and its file
README.txt                                     this layout, written by audio:relocate
audio/                                         the old flat layout, kept until it is pruned
```

