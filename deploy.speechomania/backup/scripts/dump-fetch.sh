#!/bin/sh
. "$(dirname "$0")/common.sh"
KEY="${1:-$(backup_s3 ls "s3://$BACKUP_S3_BUCKET/database/dumps/" --recursive | sort | tail -1 | awk '{print $4}')}"
[ -n "$KEY" ] || fail "no dump found in s3://$BACKUP_S3_BUCKET/database/dumps/"
OUT="${2:-/tmp/db.dump}"
backup_s3 cp "s3://$BACKUP_S3_BUCKET/$KEY" "$OUT.enc" --only-show-errors || fail "could not download $KEY"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_ENCRYPTION_PASSPHRASE -in "$OUT.enc" -out "$OUT" || fail "could not decrypt $KEY"
rm -f "$OUT.enc"
ok "$KEY decrypted to $OUT ($(wc -c < "$OUT" | tr -d ' ') bytes)"
