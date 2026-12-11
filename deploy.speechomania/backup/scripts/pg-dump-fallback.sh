#!/bin/sh
. "$(dirname "$0")/common.sh"
[ -n "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ] || { notify "Nightly pg_dump FAILED: no passphrase"; fail "BACKUP_ENCRYPTION_PASSPHRASE is not set"; }
DUMP_DIR="${DUMP_DIR:-/var/backups/speechomania/dumps}"
NAME="$(date -u +%Y%m%d-%H%M%S).dump.enc"
KEY="database/dumps/$(date -u +%Y/%m/%d)/$(date -u +%H%M%S).dump.enc"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
if ! { docker exec speechomania-db pg_dump -U "$PG_ADMIN_USER" -d "$PG_DB_NAME" -Fc > "$WORK/db.dump" \
  && [ -s "$WORK/db.dump" ] \
  && openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_ENCRYPTION_PASSPHRASE -in "$WORK/db.dump" -out "$WORK/db.dump.enc" \
  && mkdir -p "$DUMP_DIR" && chmod 700 "$DUMP_DIR" \
  && install -m 600 "$WORK/db.dump.enc" "$DUMP_DIR/$NAME"; }; then
  notify "Nightly pg_dump FAILED"
  fail "pg_dump failed, nothing kept or uploaded"
fi
find "$DUMP_DIR" -name '*.dump.enc' -mtime +"${DUMP_KEEP_DAYS:-14}" -delete
SIZE=$(wc -c < "$DUMP_DIR/$NAME" | tr -d ' ')
if ! backup_configured; then
  ok "pg_dump encrypted and kept on this server only: $DUMP_DIR/$NAME ($SIZE bytes); no backup bucket yet"
elif backup_s3 cp "$DUMP_DIR/$NAME" "s3://$BACKUP_S3_BUCKET/$KEY" --only-show-errors; then
  ok "pg_dump encrypted, kept in $DUMP_DIR/$NAME and uploaded to $KEY ($SIZE bytes)"
else
  notify "Nightly pg_dump upload FAILED (the local copy is in $DUMP_DIR)"
  fail "upload failed; kept $DUMP_DIR/$NAME"
fi
