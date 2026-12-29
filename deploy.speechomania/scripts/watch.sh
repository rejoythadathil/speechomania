#!/bin/sh
. "$(dirname "$0")/lib/common.sh"
load_env

if [ "${1:-}" = "--install" ]; then
  require_root
  [ -n "${DISCORD_WEBHOOK_URL:-}" ] || fail "Set DISCORD_WEBHOOK_URL in $ENV_FILE first"
  command -v jq >/dev/null || fail "jq is required: apt-get install jq"
  install -d -m 755 /var/log/speechomania
  printf 'SHELL=/bin/sh\nPATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin\n* * * * * root flock -n /run/speechomania-watch.lock sh %s/scripts/watch.sh >> /var/log/speechomania/watch.log 2>&1\n' "$DEPLOY_DIR" > /etc/cron.d/speechomania-watch
  chmod 644 /etc/cron.d/speechomania-watch
  ok "Production is checked every minute. Log: /var/log/speechomania/watch.log"
  exit 0
fi

[ -n "${DISCORD_WEBHOOK_URL:-}" ] || exit 0
. "$(dirname "$0")/lib/alerts.sh"
DEPLOYED="${WATCH_DEPLOYED:-/var/lib/speechomania}"
SERVICES_EXPECTED="${WATCH_SERVICES:-db pgbouncer valkey storage api-1 api-2 autoheal dozzle beszel beszel-agent}"
REPO_URL="https://github.com/${GHCR_OWNER:-}/speechomania"
level() {
  if [ "$2" -ge "$3" ]; then
    wrong "$1-$3" "$4 is ${2}% full" "$5" "$6" "$7"
  elif [ "$2" -lt $(($3 - 3)) ]; then
    fine "$1-$3" "$4 is below ${3}% again, now ${2}%"
  fi
}

if containers=$(docker ps -a --format '{{.Names}}|{{.Status}}' 2>&1); then
  fine docker "Docker is back"
  for service in $SERVICES_EXPECTED; do
    status=$(printf '%s\n' "$containers" | sed -n "s/^speechomania-$service|//p")
    case "$status" in
      *unhealthy*) wrong "service-$service" "$service is unhealthy" "$status" "$RED" 2 ;;
      Up*) fine "service-$service" "$service is back" ;;
      "") wrong "service-$service" "$service is down" "The container is gone" "$RED" 2 ;;
      *) wrong "service-$service" "$service is down" "$status" "$RED" 2 ;;
    esac
  done
else
  wrong docker "Docker is down" "No service can be checked" "$RED" 2
fi

if systemctl is-active -q nginx; then
  fine nginx "nginx is back"
else
  wrong nginx "nginx is down" "Nobody can open the site" "$RED" 2
fi

disk=$(df -P / | awk 'NR == 2 {sub("%", "", $5); print $5}')
left=$(df -Ph / | awk 'NR == 2 {print $4}')
level disk "$disk" 80 "The disk" "$left left" "$ORANGE" 2
level disk "$disk" 90 "The disk" "$left left. At 100% the database stops." "$RED" 2

memory=$(free | awk '/^Mem:/ {printf "%d", ($2 - $7) * 100 / $2}')
level memory "$memory" 90 "The memory" "It has been full for 5 minutes" "$ORANGE" 5

dumps="${DUMP_DIR:-/var/backups/speechomania/dumps}"
if [ -d "$dumps" ]; then
  if [ -n "$(find "$dumps" -name '*.dump.enc' -mmin -1560 2>/dev/null | head -n 1)" ]; then
    fine backup-late "The database is backed up again"
  else
    wrong backup-late "No database backup for more than a day" "The nightly backup didn't run or didn't finish. See /var/log/speechomania/pg-dump.log." "$RED" 2
  fi
fi

HOOK="${DISCORD_DEPLOY_WEBHOOK_URL:-$DISCORD_WEBHOOK_URL}"
for part in api app; do
  live=$(cat "$DEPLOYED/$part" 2>/dev/null || true)
  [ -n "$live" ] || continue
  image="ghcr.io/${GHCR_OWNER:-}/speechomania-$part:prod"
  newest=$(docker image inspect -f '{{.Id}}' "$image" 2>/dev/null || echo "$live")
  if [ "$newest" = "$live" ]; then
    fine "deploy-$part" "The $part update is live"
  else
    wrong "deploy-$part" "The $part update is stuck" "A new version is on the server but didn't go live. See /var/log/speechomania/deploy.log. The old version still runs." "$RED" 10
  fi
  known=$(cat "$STATE/live-$part" 2>/dev/null || true)
  if [ -z "$known" ]; then
    echo "$live" > "$STATE/live-$part"
  elif [ "$known" != "$live" ]; then
    commit=$(docker image inspect -f '{{index .Config.Labels "speechomania.commit"}}' "$live" 2>/dev/null | grep -E '^[0-9a-f]{40}$' || true)
    if [ -n "$commit" ]; then
      card "Production updated: $part" "Now on commit \`$(printf '%.7s' "$commit")\`" "$BLUE" "$REPO_URL/commit/$commit"
    else
      card "Production updated: $part" "The new version is live" "$BLUE"
    fi
    if sent "$(send POST '?wait=true')"; then echo "$live" > "$STATE/live-$part"; fi
  fi
done
rm -f "$BODY" "$REPLY"
