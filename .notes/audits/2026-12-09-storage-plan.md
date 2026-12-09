# Storage and S3 plan, 2026-12-09

The second step after the [code audit](2026-12-09-code-audit.md). What object storage holds today, what is wrong with it, the PRs that fix it, and how each PR is measured. It folds in [12-backup-plan.md](../12-backup-plan.md), so this is the one list to work from. Env handling stays as it is (one `.env` on the Droplet).

## 1. Where we are

### Buckets and paths

Bucket names come from env. The paths inside them (`audio/`, `pgbackrest/`, `pg-dump/`) are fixed in code and scripts, because they are structure, not settings.

| Bucket (env) | Path | What | Written by | Read by | Encrypted at rest | Access | Kept |
|---|---|---|---|---|---|---|---|
| `S3_MEDIA_BUCKET` (RustFS on the Droplet) | `audio/<hash>.mp3` | Recorded lesson lines | `POST /lessons/:id/voice`, `bun run audio`, `audio:import` (`common-service/voice/service:69`) | Browser `<audio>` with a signed URL (`use-voice.js:100`) | No; Docker volume on the Droplet disk | Private, signed GET, 1 hour (`MEDIA_URL_TTL_SECONDS`) | Forever, never pruned |
| same | `audio/<hash>.json` | Length and word timings | same | Server only (sync and budget scripts); timings are copied into `lessons.content` | No | n/a | Forever |
| same | any `image_key` | Lesson photos | Nobody today (photos were removed) | Would be signed for parents | | | |
| `BACKUP_S3_BUCKET` (outside provider) | `pgbackrest/…` | Full, diff and WAL | pgBackRest in the Postgres container | Restore and the monthly verify | Yes, AES-256 by us | Key on the Droplet | 5 full, 7 diff |
| same | `pg-dump/YYYY/MM/DD/*.dump` | Nightly fallback dump | `pg-dump-fallback.sh` 03:30 | Restore runbook | Provider SSE only, not by us | same key | Forever |

Not in any bucket:
- Pictures, scenes, sprites, sounds and avatars are bundled into the app (`/assets/`, cached a year). 751 sprites take 19 MB.
- Reports and exports are rendered in memory, sent `no-store`, and only their hash is kept in `audit_logs`.
- The AWS buckets `speechomania-prod-media` and `-reports` exist only in `.env.production.example` and the docs.

### Who can reach what

- **There is no per-family object.** An audio key is a hash of voice, model, settings and text, so every child gets the same file for the same line.
- **The API signs URLs only inside reads that are already scoped**: the parent's own child and assigned lessons, or staff scope. Free-game audio is signed for anonymous visitors on purpose.
- **Children have 0 bytes in storage**, so erasing a family needs nothing in storage.

### Size and growth

Measured on the local database:
- 116 published lessons hold 2,109 distinct recordings, 2,950 seconds of speech.
- A median line is 1.3 s and about 21 KB; a median lesson has 35 lines and is about 0.7 MB.
- The whole library is about 47 MB.
- Prod had 1,326 files on 2026-11-24.

Growth comes only from new or re-recorded lines. A voice change orphans every old file, doubling the bucket until pruned.

### How audio reaches the child

1. One API call loads the lesson, with a freshly signed URL on every line.
2. Each line is fetched when it is spoken: browser → nginx → RustFS. The API is not in the path.
3. Nothing is preloaded, so every line waits a network round trip.
4. **The browser cache never hits on a replay.** The signed URL changes every second (it carries `X-Amz-Date`), so replaying a lesson downloads all ~35 lines again.
5. No `Cache-Control` is set on audio.
6. A URL expires after an hour; an expired line plays silently, with no device-voice fallback.

## 2. What is wrong, most serious first

| # | Gap | Why it matters |
|---|---|---|
| 1 | Lesson audio has no copy off the Droplet | Losing the Droplet loses every recording. Re-recording costs more than a month of voice credits |
| 2 | The server can delete its own backups | One bucket, one key, and the key is on the Droplet |
| 3 | The `pg_dump` can upload a broken file and report success | `sh` without `pipefail`: a failed `pg_dump \| aws s3 cp` still uploads |
| 4 | The dump is not encrypted by us and never expires | Anyone with the bucket key reads every child's record, forever |
| 5 | The media location in nginx is a full S3 API on the internet | Every method, listing, 50 MB uploads (`single.conf.tmpl:28-38`); a leaked key can list, overwrite and delete from anywhere |
| 6 | `mediaUrl` signs any key it is given | `image_key` is any string; the day something private shares the bucket, a lesson could leak it |
| 7 | No browser caching and no preload | Each replay costs ~35 requests and ~0.7 MB; each line starts late on mobile data |
| 8 | Lines go silent after an hour | No fallback on an expired URL |
| 9 | WAL archiving is synchronous | A long S3 outage fills the disk and stops Postgres |
| 10 | Nobody outside the Droplet notices an outage, and nothing checks RustFS | |
| 11 | Audio is 128 kbps | Speech needs about half |
| 12 | Old recordings are never pruned | |
| 13 | Docs describe AWS buckets that do not exist | Misleads setup and restore |

## 3. The library: how storage is organised

Today the media bucket is one flat folder, `audio/<hash>.mp3`, and the backup bucket mixes `pgbackrest/` and `pg-dump/` at the top. A file name says nothing about which voice recorded it, what it says, or which lessons use it; only the database knows. Someone taking over the platform should be able to open either bucket and understand it without reading code.

### Target layout

Bucket names stay in env (`S3_MEDIA_BUCKET`, `BACKUP_S3_BUCKET`). Every path inside a bucket is fixed in one place in code, `common-service/storage/constants`, and in the deploy scripts for backups, so a path is never typed twice.

```
<S3_MEDIA_BUCKET>/
  README.txt                                 what this bucket is, this layout, who writes each part
  library/
    voices/<voice>/<model>/<hash>.mp3        one recorded line
    voices/<voice>/<model>/<hash>.json       { text, voice, model, settings, duration, words, recorded_at }
    pictures/lessons/<slug>/<name>.webp      lesson photos, when uploads are built
  catalog/
    lessons/<slug>.json                      written when a lesson is published: title, version, level,
                                             and every line with the library file it plays

<BACKUP_S3_BUCKET>/
  README.txt                                 what is here, how to restore each part, where the passphrase is kept
  database/pgbackrest/                       pgBackRest repository (full, diff, WAL), encrypted by pgBackRest
  database/dumps/YYYY/MM/DD/<time>.dump.enc  nightly fallback dump, encrypted by us, kept 30 days
  media/                                     nightly copy of the media bucket, same paths (library/, catalog/)
```

### Why this shape
- **Grouped by what it is, then by who made it.** `library/voices/lily/eleven_multilingual_v2/` holds every line one voice recorded with one model. Changing the voice or the model starts a new folder instead of mixing files, and the old folder can be pruned as a whole once nothing uses it.
- **Still one file per sentence.** The file name stays a hash of voice, model, settings and text, so the same sentence used in five lessons is recorded and stored once, and a changed sentence is a new file (nothing is overwritten while a child is playing).
- **Every file explains itself.** The `.json` beside each recording carries its text, voice and date, so a file can be identified without the database.
- **A catalog for people.** `catalog/lessons/<slug>.json` lists what each published lesson plays. It is written by the API on publish and is never read by the app; it is there for whoever opens the bucket.
- **Backups mirror the same paths,** so restoring media is a straight copy back.
- **A README in each bucket.** Written by the setup script, kept short, and it points to this plan and the restore runbook.

## 4. The PRs

Thirteen PRs in three phases. Safety comes first because recovery is the platform's promise (RPO 5 minutes, RTO 1 hour). Each PR is small, reversible and tested on its own.

Decisions needed before Phase A:
- Which provider holds the backups, and does it support Object Lock? (PR 3)
- Is `BACKUP_ENCRYPTION_PASSPHRASE` stored outside the Droplet, in the team password manager?
- Is the API's `S3_ACCESS_KEY_ID` the RustFS root key or a separate user? (PR 4)

### Phase A: safety

**PR 1. Media backup off the box**
- Nightly `aws s3 sync` from RustFS to `s3://$BACKUP_S3_BUCKET/media/` (the same paths as the media bucket), without `--delete`, from cron next to the dump.
- Discord alert on failure.
- Restore step in `runbooks/restore.md`: sync back into a fresh RustFS.
- Files: new `deploy.speechomania/backup/scripts/media-backup.sh`, `scripts/install-cron.sh`, `runbooks/restore.md`, `08-backup-recovery.md`.
- Test: object counts match; restore into a local RustFS and play a lesson.

**PR 2. Fix, encrypt and expire the dump**
- Dump to a temp file and check the exit code and that the file is not empty.
- Encrypt with `openssl enc -aes-256-cbc -pbkdf2` and `BACKUP_ENCRYPTION_PASSPHRASE`, upload to `database/dumps/YYYY/MM/DD/<time>.dump.enc`, delete the temp file.
- Lifecycle rule: expire `database/dumps/` after 30 days. The old `pg-dump/` folder expires on the same rule.
- Add the decrypt step to the restore runbook.
- Test: kill `pg_dump` mid-run, get an alert and no upload; decrypt a real dump and `pg_restore --list` it.

**PR 3. Protect backups from the server**
- Turn on bucket versioning, then either:
  - Object Lock in compliance mode for 35 days, if the provider supports it; or
  - a write-only key on the Droplet, with a second account that pulls copies.
- Expire old versions after 35 days.
- Move pgBackRest to `database/pgbackrest/`: set `repo1-path`, `stanza-create`, take a full backup, and keep the old `pgbackrest/` folder until its last backup passes retention (5 weeks), then delete it.
- Write `README.txt` at the top of the backup bucket.
- Test: with the Droplet's key, a delete of a backup object is refused, or leaves a recoverable version.

**PR 4. Lock the media location down**
- In nginx, allow only `GET` and `HEAD`, set a 1 KB body limit, return 404 for the bucket root (no listing), and add a `limit_req` zone and the security headers.
- Put RustFS on the Docker network so scripts reach it directly instead of through the public domain.
- Make sure the API uses a RustFS user limited to get and put on this bucket, and write down how it was made.
- Files: `nginx/templates/single.conf.tmpl`, `storage/docker-compose.yml`, `06-deployment.md`, `runbooks/prod-first-setup.md`.
- Test: from outside, `PUT`, `DELETE` and a bucket listing are refused; audio still plays.

**PR 5. Sign only known paths** (done on branch `fix-lessons`)
- `mediaUrl` refuses keys outside `audio/` and `lessons/`, through a helper in `common-service/storage/utils` with a unit test.
- `image_key` must match `lessons/<slug>/<file>`.
- Drop `avatar_key` and the unused step `audio_key` from validation.
- Test: a lesson with `image_key: 'pg-dump/x'` is refused at save; `mediaUrl('pg-dump/x')` returns null.

**PR 6. The library layout**
- `audioKey` returns `library/voices/<voice>/<model>/<hash>.mp3`; the `.json` beside it gains `text`, `voice`, `model` and `recorded_at`. The voice's folder name comes from the voice list in `common-service/voice/constants`.
- `signableKey` allows `library/` instead of `audio/` and `lessons/`; lesson validation checks the new shapes.
- New script `audio:relocate`, dry run by default: for every lesson and assessment row in any status, copy each `audio/<hash>` file to its library path, then update the key in that row inside `serial()` with a `lesson.media_moved` or `assessment.media_moved` audit row. Running it twice changes nothing.
- On publish, the API writes `catalog/lessons/<slug>.json`.
- The setup script writes `README.txt` at the top of the media bucket.
- The old `audio/` files stay until PR 10 prunes them, after a nightly backup holds the new paths.
- Files: `common-service/voice`, `common-service/storage`, `src/routes/v1/lessons` (validation, publish), `scripts/audio-relocate.js`, `scripts/audio-export.js` and `audio-import.js`, `deploy.speechomania/scripts/setup.sh`, docs.
- Test: unit tests for the new key and the relocation plan; locally, record a lesson, relocate, play it, and run the relocation again to see nothing change.

### Phase B: speed for children

**PR 7. Cacheable audio (largest win)**

The recommended option is to treat audio as public, unchanging content:
- It is already given to anonymous visitors on the free games.
- It holds no personal data, and its key is a content hash.

Changes:
- A RustFS bucket policy allowing anonymous `GetObject` on `library/voices/*` only.
- nginx sends `Cache-Control: public, max-age=31536000, immutable` for `/<bucket>/library/voices/`.
- `signAudio` returns the plain URL for voice keys; anything else (pictures, later uploads) stays signed.

The URL then never changes, so the browser (and any CDN later) caches it, and the one-hour expiry stops mattering. The alternative (signatures fixed to a time window) needs more code and only partly helps. The choice goes in `decisions.md` and `07-security-compliance.md`.

Test: open a lesson twice; on the second play every voice request is served from disk cache. A picture key fetched without a signature is still refused.

**PR 8. Preload and fall back**
- When a set starts, preload the next set's lines in `use-voice.js`.
- If a line fails to load, speak it with the device voice instead of going silent.
- Test: Fast 4G throttling, measure tap-to-sound; cut the network mid-set and hear the device voice.

**PR 9. Smaller files**
- A one-off script transcodes stored MP3s in place to mono 64 kbps. Keys stay the same, because a key hashes the inputs, not the bytes.
- New lines are recorded as `mp3_44100_64`.
- Run it after PR 1, so the originals are in the backup.
- Test: listen to 10 lines side by side; `ffprobe` shows the bitrate; lengths and word timings are unchanged.

### Phase C: housekeeping

**PR 10. `audio:prune`**
- Lists every key any lesson or assessment row still uses, in any status, and deletes unused files older than 30 days, including the old flat `audio/` folder after PR 6.
- Dry run by default.
- Run it after PR 1, so a pruned file still has a backup copy.

**PR 11. WAL safety**
- `archive-async=y` and `archive-push-queue-max=4GiB` in `pgbackrest.conf`. A long S3 outage then drops WAL and alerts, instead of filling the disk.

**PR 12. Monitoring and docs**
- RustFS liveness and bucket size in `health-check.sh`.
- An external uptime check (UptimeRobot or Better Stack) on `/health` and the app, with certificate-expiry alerts.
- Error tracking (Sentry or GlitchTip) in the API and app.
- Make `.env.production.example`, `05-environments.md`, `08-backup-recovery.md` and `prod-first-setup.md` describe RustFS on the Droplet.

**PR 13. Restore drill**
- No code: restore the database to a point in time, plus media, on a fresh Droplet.
- Record the time it took.
- Add a quarterly calendar task.

## 5. Benchmarks

Record a baseline before PR 1, then re-measure after each PR in the table.

| Measure | How | Now (expected) | After | PR |
|---|---|---|---|---|
| Media objects with a copy off the Droplet | `aws s3 ls --summarize` on both buckets | 0% | 100%, media RPO 24 h | 1 |
| Media restore time | Time `aws s3 sync` back into a fresh RustFS | not possible | minutes, recorded | 1, 13 |
| A failing dump reports failure | Kill `pg_dump` mid-run | reports success | alert, no upload | 2 |
| Dumps kept | Count objects under `database/dumps/` | grows forever | ≤ 30 | 2 |
| Backups the Droplet's key can destroy | Try a delete with that key | all | none | 3 |
| Write, list or delete reachable from the internet on the media path | `curl -X PUT/DELETE`, `curl /<bucket>/` | 3 | 0 | 4 |
| Can a newcomer tell what a media file is without the database | Open the bucket | no (`audio/<hash>`) | yes: voice folder, `.json` with the text, lesson catalog, README | 6 |
| Paths the API will sign | Unit test | any key | `audio/`, `lessons/` (done); `library/` after PR 6 | 5, 6 |
| Media requests when a lesson is replayed | DevTools Network, cache on | ~35 | ~0 (disk cache) | 7 |
| Bytes when a lesson is replayed | same | ~0.7 MB | ~0 | 7 |
| Silent lines after an hour open | Leave a lesson open > 1 h, play | silent | plays | 7, 8 |
| Tap-to-sound delay per line, Fast 4G | `performance.now()` at `speak()` and at the `playing` event | one round trip plus RustFS time (a few hundred ms) | near 0 for preloaded lines | 8 |
| Bytes per lesson, first play | DevTools | ~0.7 MB | ~0.35 MB | 9 |
| Media library size | `aws s3 ls --summarize` | ~47 MB plus orphans | ~24 MB, no orphans | 9, 10 |
| Disk-full risk during an S3 outage | Block S3, watch `pg_wal` | grows until full | capped at 4 GiB, alert | 11 |
| Time to notice storage or site down | Stop RustFS, stop the API | never (from outside) | ≤ 15 min alert | 12 |
| Full restore time (RTO) | Drill | unmeasured | recorded, target ≤ 1 h | 13 |

Commands for the baseline:

On the Droplet, after loading the env:
```sh
aws s3 ls "s3://$MEDIA_BUCKET/audio/" --recursive --summarize --endpoint-url "http://127.0.0.1:$STORAGE_HOST_PORT" | tail -2
docker exec speechomania-storage du -sh /data
```

From a laptop with a parent's session token:
```sh
L=$(curl -s -H "Authorization: Bearer $TOKEN" "$APP/v1/learning/children/$CHILD/lessons/$LESSON")
echo "$L" | wc -c
U=$(echo "$L" | jq -r '[..|.url? // empty]|.[0]')
curl -sI "$U"
for i in 1 2 3; do curl -s -o /dev/null -w '%{time_connect} %{time_starttransfer} %{size_download}\n' "$U"; done
```

In Chrome DevTools with cache on and Fast 4G: play one lesson twice, and note requests to `/<bucket>/`, bytes, how many are "(disk cache)", and the tap-to-sound delay.

## 6. What it adds up to

- **Recovery.** Every piece of data has an off-box copy the server cannot delete. Media goes from unrecoverable to restorable in minutes, and the full restore is timed.
- **Security.** The media path drops from a full S3 API to read-only for public audio. The API can no longer be tricked into signing a private file.
- **Children's experience.**
  - A replayed lesson goes from ~35 downloads (~0.7 MB) to none.
  - A first play transfers half the bytes.
  - Lines start without a network wait, and never go silent.
- **Cost and upkeep.** The bucket stops growing with orphans, and both an outage and a full disk raise an alert.
