BACKUP_SCRIPTS=$(cd "$(dirname "$0")" && pwd)
DEPLOY_DIR=$(cd "$BACKUP_SCRIPTS/../.." && pwd)
. "$DEPLOY_DIR/scripts/lib/common.sh"
load_env
. "$DEPLOY_DIR/scripts/lib/alerts.sh"
pgbackrest() { docker exec -u postgres speechomania-db pgbackrest --stanza=speechomania "$@"; }
backup_configured() { [ -n "${BACKUP_S3_ACCESS_KEY_ID:-}" ] && [ -n "${BACKUP_S3_SECRET_ACCESS_KEY:-}" ]; }
backup_s3() {
  AWS_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY" \
    aws s3 "$@" --region "$BACKUP_S3_REGION" --endpoint-url "${BACKUP_S3_SCHEME:-https}://$BACKUP_S3_ENDPOINT"
}
media_s3() {
  AWS_ACCESS_KEY_ID="$STORAGE_ACCESS_KEY" AWS_SECRET_ACCESS_KEY="$STORAGE_SECRET_KEY" \
    aws s3 "$@" --region us-east-1 --endpoint-url "http://127.0.0.1:$STORAGE_HOST_PORT"
}
days_ago() { jq -nr --argjson days "$1" 'now - $days * 86400 | todate'; }
older() { [ "$1" != "$2" ] && [ "$(printf '%s\n%s\n' "$1" "$2" | sort | head -n 1)" = "$1" ]; }
expire() {
  limit=$(days_ago "$2")
  listing=$(backup_s3 ls "s3://$BACKUP_S3_BUCKET/$1" --recursive) || [ -z "$listing" ] || return 1
  printf '%s\n' "$listing" | while read -r day time _ key; do
    [ -n "$key" ] || continue
    if older "${day}T${time}Z" "$limit"; then backup_s3 rm "s3://$BACKUP_S3_BUCKET/$key" --only-show-errors || exit 1; fi
  done
}
