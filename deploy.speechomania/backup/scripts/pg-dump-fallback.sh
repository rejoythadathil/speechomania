#!/bin/sh
. "$(dirname "$0")/common.sh"
[ -n "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ] || { backup_failed database Database "BACKUP_ENCRYPTION_PASSPHRASE is not set"; fail "BACKUP_ENCRYPTION_PASSPHRASE is not set"; }
DUMP_DIR="${DUMP_DIR:-/var/backups/speechomania/dumps}"
NAME="$(date -u +%Y%m%d-%H%M%S).dump.enc"
KEY="backup/database/dumps/$(date -u +%Y/%m/%d)/$(date -u +%H%M%S).dump.enc"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
if ! { docker exec speechomania-db pg_dump -U "$PG_ADMIN_USER" -d "$PG_DB_NAME" -Fc > "$WORK/db.dump" \
  && [ -s "$WORK/db.dump" ] \
  && openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_ENCRYPTION_PASSPHRASE -in "$WORK/db.dump" -out "$WORK/db.dump.enc" \
  && openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_ENCRYPTION_PASSPHRASE -in "$WORK/db.dump.enc" -out "$WORK/check.dump" \
  && docker exec -i speechomania-db pg_restore -l < "$WORK/check.dump" > "$WORK/contents" \
  && grep -q 'TABLE DATA' "$WORK/contents" \
  && mkdir -p "$DUMP_DIR" && chmod 700 "$DUMP_DIR" \
  && install -m 600 "$WORK/db.dump.enc" "$DUMP_DIR/$NAME"; }; then
  backup_failed database Database "Nothing was kept. See /var/log/speechomania/pg-dump.log."
  fail "pg_dump failed, nothing kept or uploaded"
fi
find "$DUMP_DIR" -name '*.dump.enc' -mtime +"${DUMP_KEEP_DAYS:-14}" -delete
SIZE=$(wc -c < "$DUMP_DIR/$NAME" | tr -d ' ')
SUMMARY="$((SIZE / 1024)) KB, encrypted, opened again to check it, $(find "$DUMP_DIR" -name '*.dump.enc' | wc -l | tr -d ' ') kept"
if ! backup_configured; then
  backed_up database Database "$SUMMARY on this server only"
  ok "pg_dump encrypted and kept on this server only: $DUMP_DIR/$NAME ($SIZE bytes); no backup bucket yet"
elif backup_s3 cp "$DUMP_DIR/$NAME" "s3://$BACKUP_S3_BUCKET/$KEY" --only-show-errors; then
  expire backup/database/dumps/ 30 || true
  backed_up database Database "$SUMMARY, and copied to the backup bucket"
  ok "pg_dump encrypted, kept in $DUMP_DIR/$NAME and uploaded to $KEY ($SIZE bytes)"
else
  backup_failed database Database "It couldn't be copied to the backup bucket. The copy on this server is fine."
  fail "upload failed; kept $DUMP_DIR/$NAME"
fi
