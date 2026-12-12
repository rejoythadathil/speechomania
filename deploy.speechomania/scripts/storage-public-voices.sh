#!/bin/sh
. "$(dirname "$0")/lib/common.sh"
require_root
load_env
POLICY=$(printf '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":["*"]},"Action":["s3:GetObject"],"Resource":["arn:aws:s3:::%s/library/voices/*"]}]}' "$MEDIA_BUCKET")
export POLICY MEDIA_BUCKET
docker run --rm --network "${STORAGE_NETWORK:-speechomania-network}" \
  -e MC_HOST_store="http://$STORAGE_ACCESS_KEY:$STORAGE_SECRET_KEY@${STORAGE_ADDRESS:-speechomania-storage:9000}" \
  -e POLICY -e MEDIA_BUCKET \
  alpine:3.24 sh -c 'apk add --no-cache minio-client >/dev/null \
    && printf "%s" "$POLICY" > /tmp/policy.json \
    && mcli anonymous set-json /tmp/policy.json "store/$MEDIA_BUCKET"' >/dev/null \
  || fail "could not set the read rule for recorded voices"
ok "Anyone can read $MEDIA_BUCKET/library/voices/; everything else in the bucket stays private"
