#!/bin/sh
. "$(dirname "$0")/common.sh"
backup_configured || exit 0
HOOK="${DISCORD_DEPLOY_WEBHOOK_URL:-${DISCORD_WEBHOOK_URL:-}}"
KEEP_DAYS="${BUILD_KEEP_DAYS:-15}"
SITE="${SITE_DIR:-/var/www/$APP_FQDN}"
CUTOFF=$(days_ago "$KEEP_DAYS")
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
moved=0
deleted=0
failed=""

stored() { backup_s3 ls "s3://$BACKUP_S3_BUCKET/system/builds/$1/" 2>/dev/null | grep -q -- "$2"; }

pack() {
  if [ "$1" = api ]; then
    docker save "$2" > "$WORK/image.tar" && zstd -q -T1 -f "$WORK/image.tar" -o "$3" && rm -f "$WORK/image.tar"
  else
    container=$(docker create "$2" none) || return 1
    docker cp "$container:/app-dist.tar.gz" "$3" >/dev/null
    copied=$?
    docker rm "$container" >/dev/null
    return "$copied"
  fi
}

archive() {
  short=$(printf '%s' "$2" | cut -c8-19)
  ! stored "$1" "$short" || return 0
  case "$1" in api) end=tar.zst ;; *) end=tar.gz ;; esac
  file="$(printf '%.10s' "$3")-$short.$end"
  pack "$1" "$2" "$WORK/$file" && [ -s "$WORK/$file" ] || return 1
  size=$(wc -c < "$WORK/$file" | tr -d ' ')
  backup_s3 cp "$WORK/$file" "s3://$BACKUP_S3_BUCKET/system/builds/$1/$file" --only-show-errors || return 1
  rm -f "$WORK/$file"
  [ "$(backup_s3 ls "s3://$BACKUP_S3_BUCKET/system/builds/$1/$file" | awk '{print $3}')" = "$size" ] || return 1
  moved=$((moved + 1))
}

drop() {
  docker rmi "$2" >/dev/null 2>&1 || return 0
  if [ "$1" = app ]; then short=$(printf '%s' "$2" | cut -c8-19); rm -rf "$SITE/releases/${short:?}"; fi
}

for part in api app; do
  docker images -q --no-trunc --filter dangling=true | sort -u | while read -r id; do
    docker image inspect -f '{{.Created}} {{.Id}} {{json .Identity}}' "$id" | grep "/speechomania-$part\"" || true
  done | sort -r > "$WORK/list"
  newest=1
  while read -r created id _; do
    if [ "$newest" = 1 ]; then
      newest=0
      archive "$part" "$id" "$created" || failed="$failed $part"
    elif older "$created" "$CUTOFF"; then
      drop "$part" "$id"
      deleted=$((deleted + 1))
    elif archive "$part" "$id" "$created"; then
      drop "$part" "$id"
    else
      failed="$failed $part"
    fi
  done < "$WORK/list"
done

expire system/builds/ "$KEEP_DAYS" || failed="$failed cleanup"

if [ -n "$failed" ]; then
  backup_failed builds "Old build" "Not moved to the storage bucket:$failed. They stay on the server and are tried again tomorrow."
  fail "not archived:$failed"
fi
fine backup-builds "Old builds are stored again"
[ "$((moved + deleted))" = 0 ] || say "🟢 Old builds: $moved moved to the storage bucket for $KEEP_DAYS days, $deleted older ones deleted from the server"
rm -f "$BODY" "$REPLY"
ok "old builds: $moved stored, $deleted deleted"
