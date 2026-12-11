#!/bin/sh
. "$(dirname "$0")/common.sh"
RULES='{"Rules":[
{"ID":"dumps-30-days","Filter":{"Prefix":"database/dumps/"},"Status":"Enabled","Expiration":{"Days":30}},
{"ID":"old-dumps-30-days","Filter":{"Prefix":"pg-dump/"},"Status":"Enabled","Expiration":{"Days":30}}
]}'
AWS_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY" \
  aws s3api put-bucket-lifecycle-configuration --bucket "$BACKUP_S3_BUCKET" --lifecycle-configuration "$RULES" \
  --region "$BACKUP_S3_REGION" --endpoint-url "${BACKUP_S3_SCHEME:-https}://$BACKUP_S3_ENDPOINT" \
  || fail "could not set the lifecycle rules on $BACKUP_S3_BUCKET"
ok "dumps in $BACKUP_S3_BUCKET expire after 30 days"
