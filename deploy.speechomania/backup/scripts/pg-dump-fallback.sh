#!/bin/sh
. "$(dirname "$0")/common.sh"
[ -n "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ] || { notify "Nightly pg_dump FAILED: no passphrase"; fail "BACKUP_ENCRYPTION_PASSPHRASE is not set"; }
KEY="database/dumps/$(date -u +%Y/%m/%d)/$(date -u +%H%M%S).dump.enc"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
if docker exec speechomania-db pg_dump -U "$PG_ADMIN_USER" -d "$PG_DB_NAME" -Fc > "$WORK/db.dump" \
  && [ -s "$WORK/db.dump" ] \
  && openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_ENCRYPTION_PASSPHRASE -in "$WORK/db.dump" -out "$WORK/db.dump.enc" \
  && backup_s3 cp "$WORK/db.dump.enc" "s3://$BACKUP_S3_BUCKET/$KEY" --only-show-errors; then
  ok "pg_dump encrypted and uploaded to $KEY ($(wc -c < "$WORK/db.dump.enc" | tr -d ' ') bytes)"
else
  notify "Nightly pg_dump FAILED"
  fail "pg_dump failed, nothing uploaded"
fi
