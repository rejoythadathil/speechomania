#!/bin/sh
. "$(dirname "$0")/lib/common.sh"
require_root
load_env
API_ENV="$API_DIR/.env"
[ -f "$API_ENV" ] || fail "Missing $API_ENV"
USER_KEY=speechomania-api
SECRET=$(openssl rand -hex 24)
POLICY=$(printf '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":["s3:GetObject","s3:PutObject"],"Resource":["arn:aws:s3:::%s/*"]},{"Effect":"Allow","Action":["s3:ListBucket","s3:GetBucketLocation"],"Resource":["arn:aws:s3:::%s"]}]}' "$MEDIA_BUCKET" "$MEDIA_BUCKET")
export USER_KEY SECRET POLICY
docker run --rm --network "${STORAGE_NETWORK:-speechomania-network}" \
  -e MC_HOST_store="http://$STORAGE_ACCESS_KEY:$STORAGE_SECRET_KEY@${STORAGE_ADDRESS:-speechomania-storage:9000}" \
  -e USER_KEY -e SECRET -e POLICY \
  alpine:3.24 sh -c 'apk add --no-cache minio-client >/dev/null \
    && printf "%s" "$POLICY" > /tmp/policy.json \
    && mcli admin policy create store speechomania-api-media /tmp/policy.json \
    && mcli admin user add store "$USER_KEY" "$SECRET" \
    && { mcli admin policy attach store speechomania-api-media --user "$USER_KEY" || mcli admin user info store "$USER_KEY" | grep -q speechomania-api-media; }' >/dev/null \
  || fail "could not create the storage user"
sed -i.bak -e "s|^S3_ACCESS_KEY_ID=.*|S3_ACCESS_KEY_ID=$USER_KEY|" -e "s|^S3_SECRET_ACCESS_KEY=.*|S3_SECRET_ACCESS_KEY=$SECRET|" "$API_ENV" && rm -f "$API_ENV.bak"
ok "API storage user $USER_KEY reads and writes $MEDIA_BUCKET only; restart the API to use it"
