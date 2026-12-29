# Runbook: restore Postgres

Targets: lose at most 5 minutes of data (RPO), back up within 1 hour on a fresh VM (RTO). Point-in-time recovery covers the last 30 days. See [08-backup-recovery.md](../08-backup-recovery.md).

## Automatic monthly check
`verify-restore.sh` runs from cron on the 1st of each month. It restores the latest backup into a scratch database, checks row counts, drops it and posts the result to Discord. A failure there is treated as an incident: backups are not trusted until it passes again.

## Point-in-time restore
Use when data is lost or corrupted, or the VM is gone.

1. **Pick the target time** (UTC), just before the bad event. Write it down.
2. **Stop writes** on the old VM if it still runs. The restore script also stops `api-1` and `api-2` itself.
3. **Get a VM:** the existing one, or a fresh one set up with [prod-first-setup.md](prod-first-setup.md) steps 1–5.
4. **Restore:**
   ```bash
   sudo sh /opt/speechomania/deploy.speechomania/backup/scripts/restore-pitr.sh --time "2026-11-02 10:41:00+00"
   ```
5. **Verify** before opening traffic:
   - [ ] row counts for `users`, `children`, `attempts`, `remarks` look right
   - [ ] the latest `audit_logs` entry is just before the target time
   - [ ] sign in as a test admin and open one child record
6. **Start the app:** `deploy-images.sh --tag <last good sha> --no-migrate`.
7. **Point DNS** at the new VM if it changed (Cloudflare, proxied).
8. **Re-enable backups** and take a fresh full backup.
9. **Record** the start and end times and the actual RTO in the wiki.

## If pgBackRest is unusable
Restore the nightly `pg_dump`. This loses everything since that dump (up to 24 hours), so it is the last resort.

Dumps are in `s3://<backup bucket>/backup/database/dumps/YYYY/MM/DD/<HHMMSS>.dump.enc`, encrypted with `BACKUP_ENCRYPTION_PASSPHRASE` (kept in the Droplet's `.env`; a lost Droplet needs that value from wherever it was saved). They expire after 30 days. Dumps from before 2026-12-11 are under `pg-dump/`, unencrypted.

1. Download and decrypt the newest dump (or pass a key, or a local `.dump.enc` file, to pick one). Without backup bucket keys it reads the newest file in `/var/backups/speechomania/dumps` on the server:
   ```bash
   sudo sh /opt/speechomania/deploy.speechomania/backup/scripts/dump-fetch.sh
   ```
   It writes `/tmp/db.dump`.
2. Check it: `docker cp /tmp/db.dump speechomania-db:/tmp/db.dump && docker exec speechomania-db pg_restore --list /tmp/db.dump | head`.
3. Restore into an empty database with `pg_restore -U "$PG_ADMIN_USER" -d <database> /tmp/db.dump`, check row counts, then delete `/tmp/db.dump*`.

## Restore lesson media
Recorded lesson audio lives in RustFS on the Droplet. `media-backup.sh` copies it every night at 04:15 UTC to `s3://<backup bucket>/media/`, keeping the same paths, and never deletes anything there. It keeps a local mirror in `/var/backups/speechomania/media`.

1. **Get a VM** with RustFS running ([prod-first-setup.md](prod-first-setup.md)).
2. **Restore:**
   ```bash
   sudo sh /opt/speechomania/deploy.speechomania/backup/scripts/media-restore.sh
   ```
   It copies the backup's `media/` into `MEDIA_BUCKET`, creating the bucket if needed. Pass a bucket name to restore somewhere else first, for example `media-restore.sh speechomania-media-check`.
3. **Verify:** the script prints the number of files; play one lesson in child mode and check its voice.

## Drills
- Before launch: full restore on a fresh VM.
- Then quarterly. A drill that takes longer than 1 hour is a bug to fix.
