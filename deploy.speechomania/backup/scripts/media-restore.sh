#!/bin/sh
. "$(dirname "$0")/common.sh"
MIRROR="${MEDIA_MIRROR_DIR:-/var/backups/speechomania/media}"
TARGET="${1:-$MEDIA_BUCKET}"
mkdir -p "$MIRROR"
media_s3 mb "s3://$TARGET" >/dev/null 2>&1 || true
backup_s3 sync "s3://$BACKUP_S3_BUCKET/media" "$MIRROR" --only-show-errors || fail "could not read s3://$BACKUP_S3_BUCKET/media"
media_s3 sync "$MIRROR" "s3://$TARGET" --only-show-errors || fail "could not write s3://$TARGET"
ok "restored $(find "$MIRROR" -type f | wc -l | tr -d ' ') files into s3://$TARGET"
