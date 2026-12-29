#!/bin/sh
. "$(dirname "$0")/common.sh"
MIRROR="${MEDIA_MIRROR_DIR:-/var/backups/speechomania/media}"
mkdir -p "$MIRROR"
if media_s3 sync "s3://$MEDIA_BUCKET" "$MIRROR" --only-show-errors \
  && backup_s3 sync "$MIRROR" "s3://$BACKUP_S3_BUCKET/media" --only-show-errors; then
  backed_up media "Voices and media" "$(find "$MIRROR" -type f | wc -l | tr -d ' ') files"
  ok "media copied: $(find "$MIRROR" -type f | wc -l | tr -d ' ') files in $MIRROR and s3://$BACKUP_S3_BUCKET/media"
else
  backup_failed media "Voices and media" "See /var/log/speechomania/media-backup.log."
  fail "media backup failed"
fi
