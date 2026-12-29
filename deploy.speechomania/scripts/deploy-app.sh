#!/bin/sh
. "$(dirname "$0")/lib/common.sh"
require_root
load_env

ARCHIVE="${1:?usage: deploy-app.sh <app-dist.tar.gz> [release-name]}"
RELEASE="${2:-$(date -u +%Y%m%d%H%M%S)}"
SITE="/var/www/$APP_FQDN"

install -d -m 755 "$SITE/releases/$RELEASE"
tar -xzf "$ARCHIVE" -C "$SITE/releases/$RELEASE"
[ -f "$SITE/releases/$RELEASE/index.html" ] || fail "The archive has no index.html at its root"
if [ -d "$SITE/releases/$RELEASE/pictures" ]; then
  AWS_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY" \
    aws s3 sync "$SITE/releases/$RELEASE/pictures" "s3://$BACKUP_S3_BUCKET/asset/pictures" \
    --acl public-read --cache-control "public, max-age=31536000, immutable" --only-show-errors \
    --region "$BACKUP_S3_REGION" --endpoint-url "${BACKUP_S3_SCHEME:-https}://$BACKUP_S3_ENDPOINT" ||
    fail "The pictures were not uploaded; the site stays on its current release"
  rm -r "$SITE/releases/$RELEASE/pictures"
fi
ln -sfn "$SITE/releases/$RELEASE" "$SITE/current.next"
mv -T "$SITE/current.next" "$SITE/current"
ls -1dt "$SITE"/releases/* | tail -n +6 | xargs -r rm -rf
ok "$APP_FQDN now serves release $RELEASE"
