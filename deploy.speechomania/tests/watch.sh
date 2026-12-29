#!/bin/sh
set -eu
HERE=$(cd "$(dirname "$0")/.." && pwd)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/deployed" "$T/state"
printf 'BASE_DOMAIN=example.test\nGHCR_OWNER=me\nDISCORD_WEBHOOK_URL=https://discord.test/hook\nDISCORD_DEPLOY_WEBHOOK_URL=https://discord.test/deployhook\nBACKUP_ENCRYPTION_PASSPHRASE=test\nPG_ADMIN_USER=a\nPG_DB_NAME=b\n' > "$T/.env"
cat > "$T/bin/docker" <<'SH'
#!/bin/sh
case "$*" in
  ps*) cat "$T/ps" ;;
  *pg_dump*) [ ! -e "$T/nodump" ] && echo dump ;;
  *pg_restore*) grep -q dump && echo 'TABLE DATA users' ;;
  *Labels*) echo 0123456789abcdef0123456789abcdef01234567 ;;
  *speechomania-app:prod) cat "$T/newest" ;;
  *speechomania-api:prod) cat "$T/deployed/api" ;;
esac
SH
cat > "$T/bin/systemctl" <<'SH'
#!/bin/sh
exit 0
SH
cat > "$T/bin/df" <<'SH'
#!/bin/sh
printf 'Filesystem Size Used Avail Use%% Mounted\n/dev/x 58G 1G 9G %s%% /\n' "$(cat "$T/disk")"
SH
cat > "$T/bin/free" <<'SH'
#!/bin/sh
printf 'x\nMem: 100 50 0 0 0 50\n'
SH
cat > "$T/bin/curl" <<'SH'
#!/bin/sh
[ ! -e "$T/offline" ] || { printf 000; exit 6; }
while [ $# -gt 0 ]; do
  case "$1" in
    -o) reply=$2 ;;
    -X) method=$2 ;;
    --data-binary) body=${2#@} ;;
  esac
  shift
done
echo '{"id":"42"}' > "$reply"
url=$(cat)
case "$url" in *deployhook*) room='deploy ' ;; *) room='' ;; esac
url=$(printf '%s' "$url" | sed 's/.*hook//; s/"$//')
jq -r --arg m "$room$method $url" '$m + " " + (.content // .embeds[0].title)' "$body" >> "$T/said"
printf 200
SH
chmod +x "$T"/bin/*
export T WATCH_STATE="$T/state" WATCH_DEPLOYED="$T/deployed" WATCH_SERVICES="db api-1" DUMP_DIR="$T/dumps" DEPLOY_DIR="$T" PATH="$T/bin:$PATH"

mkdir -p "$T/scripts" "$T/backup"
cp -R "$HERE/scripts/lib" "$T/scripts/lib"
cp "$HERE/scripts/watch.sh" "$T/scripts/"
cp -R "$HERE/backup/scripts" "$T/backup/scripts"

check() {
  : > "$T/said"
  sh "$T/${3:-scripts/watch.sh}" >/dev/null 2>&1 || true
  if [ "$(cat "$T/said")" != "$2" ]; then
    printf 'FAIL %s\n  wanted: %s\n  got: %s\n' "$1" "$2" "$(cat "$T/said")"
    exit 1
  fi
  echo "ok $1"
}

UP='speechomania-db|Up 2 days (healthy)
speechomania-api-1|Up 1 second (health: starting)'
echo "$UP" > "$T/ps"
echo 45 > "$T/disk"
echo one > "$T/deployed/api"
echo one > "$T/deployed/app"
echo one > "$T/newest"
check 'a healthy server says nothing' ''
printf 'speechomania-db|Restarting (1) 5 seconds ago\nspeechomania-api-1|Up 1 hour (unhealthy)\n' > "$T/ps"
check 'one blip says nothing' ''
touch "$T/offline"
check 'an alert waits for the connection' ''
rm "$T/offline"
check 'a lasting problem is told' 'POST ?wait=true db is down
POST ?wait=true api-1 is unhealthy'
check 'and only once' ''
echo "$UP" > "$T/ps"
check 'its end changes the same card' 'PATCH /messages/42 db is back
POST ?wait=true 🟢 db is back after less than a minute
PATCH /messages/42 api-1 is back
POST ?wait=true 🟢 api-1 is back after less than a minute'
echo 85 > "$T/disk"
check 'a full disk is checked twice' ''
check 'a full disk is told' 'POST ?wait=true The disk is 85% full'
echo 78 > "$T/disk"
check 'just below the limit is not the end' ''
echo 60 > "$T/disk"
check 'room again' 'PATCH /messages/42 The disk is below 80% again, now 60%
POST ?wait=true 🟢 The disk is below 80% again, now 60% after less than a minute'
echo two > "$T/newest"
for _ in 1 2 3 4 5 6 7 8 9; do check 'a deploy gets time' ''; done
check 'a stuck deploy is told' 'deploy POST ?wait=true The app update is stuck'
echo two > "$T/deployed/app"
check 'a finished deploy is told' 'deploy PATCH /messages/42 The app update is live
deploy POST ?wait=true 🟢 The app update is live after less than a minute
deploy POST ?wait=true Production updated: app'
check 'and only once more' ''
backup=backup/scripts/pg-dump-fallback.sh
touch "$T/nodump"
check 'a failed backup is told' 'POST ?wait=true Database backup failed' "$backup"
rm "$T/nodump"
check 'a good backup ends it and says so' 'PATCH /messages/42 Database backup works again
POST ?wait=true 🟢 Database backup works again after less than a minute
POST ?wait=true 🟢 Database backup finished: 0 KB, encrypted, opened again to check it, 1 kept on this server only' "$backup"
check 'a fresh backup is fine' ''
touch -t 202001010000 "$T"/dumps/*
check 'an old backup is checked twice' ''
check 'an old backup is told' 'POST ?wait=true No database backup for more than a day'
