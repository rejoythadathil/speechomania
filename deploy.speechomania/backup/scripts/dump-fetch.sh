#!/bin/sh
. "$(dirname "$0")/common.sh"
DUMP_DIR="${DUMP_DIR:-/var/backups/speechomania/dumps}"
OUT="${2:-/tmp/db.dump}"
if [ -n "${1:-}" ] && [ -f "$1" ]; then
  SOURCE="$1"
elif [ -z "${1:-}" ] && ! backup_configured; then
  SOURCE=$(ls -1 "$DUMP_DIR"/*.dump.enc 2>/dev/null | sort | tail -1)
  [ -n "$SOURCE" ] || fail "no dump found in $DUMP_DIR"
else
  KEY="${1:-$(backup_s3 ls "s3://$BACKUP_S3_BUCKET/backup/database/dumps/" --recursive | sort | tail -1 | awk '{print $4}')}"
  [ -n "$KEY" ] || fail "no dump found in s3://$BACKUP_S3_BUCKET/backup/database/dumps/"
  backup_s3 cp "s3://$BACKUP_S3_BUCKET/$KEY" "$OUT.enc" --only-show-errors || fail "could not download $KEY"
  SOURCE="$OUT.enc"
fi
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_ENCRYPTION_PASSPHRASE -in "$SOURCE" -out "$OUT" || fail "could not decrypt $SOURCE"
rm -f "$OUT.enc"
ok "$SOURCE decrypted to $OUT ($(wc -c < "$OUT" | tr -d ' ') bytes)"
