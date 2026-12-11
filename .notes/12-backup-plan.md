# Backup plan (next piece of work)

The audit on 2026-12-08 compared `08-backup-recovery.md` with what `deploy.speechomania` actually does. Postgres backups through pgBackRest are in good shape. The gaps are elsewhere. Env handling stays as it is: one `.env` on the Droplet, no secrets service.

## What runs today

| What | Where it goes | Path | Schedule | Encrypted by us | Cleaned up |
|---|---|---|---|---|---|
| pgBackRest full + diff + WAL | `BACKUP_S3_BUCKET` | `/pgbackrest/…` (`database/config/pgbackrest.conf`) | full Sun 02:00, diff Mon–Sat 02:00, WAL continuous | yes, AES-256 with `BACKUP_ENCRYPTION_PASSPHRASE` | yes, 5 full / 7 diff |
| `pg_dump` fallback | same bucket, same keys | `pg-dump/YYYY/MM/DD/speechomania-HHMMSS.dump` (`backup/scripts/pg-dump-fallback.sh`) | daily 03:30 | no, only the provider's `--sse AES256` | never |
| Lesson audio (RustFS) | Droplet disk only | `audio/<hash>.mp3`, `audio/<hash>.json` in `MEDIA_BUCKET` | written when audio is recorded | no | never (old lines stay when text changes) |

## Gaps, most serious first

1. **Lesson audio has no backup.** Losing the Droplet loses every recorded line.
2. **The server can delete its own backups.** Both copies use one bucket and one key, and that key is on the Droplet.
3. **The `pg_dump` can upload a broken file and report success.** The scripts run `set -eu` without `pipefail` (dash), so a failed `pg_dump | aws s3 cp` still uploads.
4. **The dump is not encrypted by us.** Anyone with the bucket key can read every child's record.
5. **Dumps are kept forever.** Nothing expires `pg-dump/`.
6. **The backup passphrase has one copy.** If it exists only in the Droplet's `.env`, a lost Droplet means unreadable backups. The runbook says to put it in the team password manager; confirm it is there.
7. **WAL can fill the disk** if S3 is unreachable, because archiving is synchronous.
8. **Nobody outside the Droplet notices it is down.** The only checks run on the Droplet.

## Target layout in the backup bucket

```
<BACKUP_S3_BUCKET>/
  pgbackrest/                       unchanged (moving it would break restores of existing backups)
  pg-dump/YYYY/MM/DD/*.dump.enc     encrypted by us, expires after 30 days
  media/audio/<hash>.mp3|.json      nightly copy of the media bucket, only new files
```

## Steps, one PR each

1. **Fix and encrypt the dump.**
   - Dump to a temp file and check `pg_dump`'s exit code and that the file is not empty.
   - Encrypt with `openssl enc -aes-256-cbc -pbkdf2`, using `BACKUP_ENCRYPTION_PASSPHRASE`.
   - Upload, then delete the temp file.
   - Add the decrypt step to `runbooks/restore.md`.
2. **Media backup.**
   - Nightly `aws s3 sync` from RustFS (`127.0.0.1:9000`, `MEDIA_BUCKET`) to `s3://$BACKUP_S3_BUCKET/media/`, without `--delete`.
   - It runs from cron next to the dump and posts to Discord on failure.
   - Add a restore step: sync back into a fresh RustFS.
3. **Protect backups from the server.**
   - Turn on bucket versioning.
   - Then, depending on the provider:
     - with Object Lock (compliance, 35 days): turn it on;
     - otherwise: a second account or bucket that pulls copies, while the Droplet's key can only `PutObject`.
   - Check which the backup provider supports first.
4. **Retention.**
   - A lifecycle rule expiring `pg-dump/` after 30 days and old versions after 35.
   - Record it in `08-backup-recovery.md`.
5. **WAL safety.** `archive-async=y` and `archive-push-queue-max=4GiB` in `pgbackrest.conf`, so a long S3 outage drops WAL (and alerts) instead of filling the disk.
6. **Outside monitoring.**
   - An external uptime check (UptimeRobot or Better Stack, free) on `/health` and the app page, with certificate expiry alerts.
   - Error tracking (Sentry or GlitchTip) in the API and the app.
7. **Prove it.**
   - Restore drill on a fresh Droplet: database to a point in time, plus media.
   - Record the RTO.
   - Make the quarterly drill a calendar task.

## Old lesson audio (after the backup is safe)

An `audio:prune` script:
- lists every audio key the lessons and assessments still use;
- deletes files no lesson has used for 30 days;
- dry run by default.

Run it after step 2, so a pruned file still has a copy in `media/`.

## Decisions needed before starting

- Which provider and account holds the backups, and does it support Object Lock?
- Confirm `BACKUP_ENCRYPTION_PASSPHRASE` is stored outside the Droplet.
