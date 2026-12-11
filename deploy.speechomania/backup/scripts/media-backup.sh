#!/bin/sh
. "$(dirname "$0")/common.sh"
MIRROR="${MEDIA_MIRROR_DIR:-/var/backups/speechomania/media}"
mkdir -p "$MIRROR"
if media_s3 sync "s3://$MEDIA_BUCKET" "$MIRROR" --only-show-errors \
  && backup_s3 sync "$MIRROR" "s3://$BACKUP_S3_BUCKET/media" --only-show-errors; then
  ok "media copied: $(find "$MIRROR" -type f | wc -l | tr -d ' ') files in $MIRROR and s3://$BACKUP_S3_BUCKET/media"
else
  notify "Nightly media backup FAILED"
  fail "media backup failed"
fi
