# Foundation: Backup & Recovery (done in phase 0, before features)
We run on a single VM, so it is a single point of failure. We accept that only with a tested recovery plan.

**Targets**
- RPO (max data loss): 5 minutes.
- RTO (max downtime): 1 hour to restore on a fresh VM.

**Postgres**
- This is the one place we go further than xam. xam takes a nightly `pg_dump`, which means up to 24 hours of lost data. Speechomania uses pgBackRest (or WAL-G) with continuous WAL archiving to object storage. This gives point-in-time recovery to any second within the retention window.
- A full backup weekly and differential backups daily.
- Retention: 30 days of point-in-time recovery.
- Backups go to a DigitalOcean Space in Singapore (the Droplet is in Bangalore). It is the same account and the server's key can delete from it, so a second copy under another account is still to do.
- Backups are encrypted.

**Media and reports**
- Lesson audio is in RustFS on the Droplet (`MEDIA_BUCKET`). `backup/scripts/media-backup.sh` runs nightly at 04:15 UTC: it mirrors the bucket to `/var/backups/speechomania/media`, then copies the mirror to `s3://$BACKUP_S3_BUCKET/media/` with the same paths. It never deletes from the backup, and a failure posts to Discord.
- `backup/scripts/media-restore.sh [bucket]` copies the backup back into RustFS. Steps are in [runbooks/restore.md](runbooks/restore.md).

- The original generated pictures (not in git) are in `original-pictures/`, copied by hand on 2026-12-29. New originals are added the same way.

**Old builds**
- `backup/scripts/archive-builds.sh` runs after every production update and at 04:45 UTC. It copies each replaced API image and website build to `system/builds/api/` and `system/builds/app/`, checks the size, then deletes the server's copy. The build just before the live one is copied but also stays on the server, for a quick rollback.
- A build leaves the bucket 15 days after it was stored (`BUILD_KEEP_DAYS`). A failed copy keeps the build on the server, alerts, and is tried again the next day. Bringing one back: [runbooks/rollback.md](runbooks/rollback.md).

**Valkey**
- AOF persistence on, so queued jobs survive a restart. Valkey holds nothing that can't be rebuilt.

**The VM itself**
- The VM is disposable: everything needed to rebuild it lives in `deploy.speechomania` (Docker Compose, provisioning script, config templates).
- Production secrets are backed up separately in a secrets store.
- Nightly VM disk snapshots are a convenience on top of this, not the recovery plan.
- A nightly `pg_dump` to S3 is kept as a second, independent copy (as in xam). `pg-dump-fallback.sh` writes it to a temp file, checks the exit code and size, encrypts it with `BACKUP_ENCRYPTION_PASSPHRASE` (AES-256, PBKDF2) and keeps it in `/var/backups/speechomania/dumps` for 14 days (`DUMP_KEEP_DAYS`) and, when the backup bucket keys are set, also uploads `backup/database/dumps/YYYY/MM/DD/<HHMMSS>.dump.enc`; a failure keeps and uploads nothing and sends an alert. The same script deletes dumps in the bucket after 30 days.

**Proof**
- pgBackRest is installed inside the Postgres image (`deploy.speechomania/database/postgres/Dockerfile`), because Postgres itself runs `archive_command` to push WAL. There is no separate backup container.
- `deploy.speechomania/backup/scripts/restore-pitr.sh` restores Postgres to a given timestamp on a fresh VM.
- `verify-restore.sh` runs from cron on the 1st of every month: restores the latest backup into a scratch database, checks row counts, drops it and posts the result to Discord (as in xam).
- A full restore drill on a fresh VM before launch and then quarterly. Each drill records the actual RTO in the wiki.
- Alerts go by email (`ALERT_EMAIL` through `SMTP_URL`, sent with curl) and to Discord if `DISCORD_WEBHOOK_URL` is set. The same alert is sent at most once every 6 hours. `scripts/alert-test.sh` sends a test.
  - a backup or WAL archive job failed
  - with no backup bucket, more than 500 WAL files waiting to be archived
  - disk is above 80%
  - the uptime check failed

**Later (not phase 0):** a warm standby VM with streaming replication, once the business needs an RTO under 1 hour.
