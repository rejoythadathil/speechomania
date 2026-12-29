#!/bin/sh
. "$(dirname "$0")/lib/common.sh"
require_root
load_env
mkdir -p /var/log/speechomania

BUCKET_JOBS=""
if [ -n "${BACKUP_S3_ACCESS_KEY_ID:-}" ] && [ -n "${BACKUP_S3_SECRET_ACCESS_KEY:-}" ]; then
  BUCKET_JOBS="0 2 * * 0 root $DEPLOY_DIR/backup/scripts/backup.sh full >> /var/log/speechomania/backup.log 2>&1
0 2 * * 1-6 root $DEPLOY_DIR/backup/scripts/backup.sh diff >> /var/log/speechomania/backup.log 2>&1
15 4 * * * root $DEPLOY_DIR/backup/scripts/media-backup.sh >> /var/log/speechomania/media-backup.log 2>&1
45 4 * * * root flock -n /run/speechomania-deploy.lock sh $DEPLOY_DIR/backup/scripts/archive-builds.sh >> /var/log/speechomania/builds.log 2>&1
0 4 1 * * root $DEPLOY_DIR/backup/scripts/verify-restore.sh >> /var/log/speechomania/verify-restore.log 2>&1"
fi

cat > /etc/cron.d/speechomania <<CRON
SHELL=/bin/sh
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
30 3 * * * root $DEPLOY_DIR/backup/scripts/pg-dump-fallback.sh >> /var/log/speechomania/pg-dump.log 2>&1
*/15 * * * * root $DEPLOY_DIR/backup/scripts/health-check.sh >> /var/log/speechomania/health.log 2>&1
$BUCKET_JOBS
CRON
chmod 644 /etc/cron.d/speechomania
if [ -n "$BUCKET_JOBS" ]; then
  ok "Cron installed at /etc/cron.d/speechomania with the backup bucket jobs"
else
  ok "Cron installed at /etc/cron.d/speechomania: nightly dump kept on this server and health checks; no backup bucket yet, so pgBackRest and media jobs are left out"
fi
