RED=15026509
ORANGE=16098596
BLUE=4099071
GREEN=3187820
STATE="${WATCH_STATE:-/var/lib/speechomania/watch}"
HOOK="${DISCORD_WEBHOOK_URL:-}"
BODY="$STATE/body.$$"
REPLY="$STATE/reply.$$"
NOW=$(date +%s)
mkdir -p "$STATE"

send() {
  [ -n "$HOOK" ] || { printf 000; return 0; }
  method="$1"
  path="$2"
  printf 'url = "%s%s"\n' "$HOOK" "$path" \
    | curl -sS --max-time 15 -o "$REPLY" -w '%{http_code}' -X "$method" -H 'content-type: application/json' --data-binary @"$BODY" -K - 2>/dev/null
}

card() {
  jq -n --arg title "$1" --arg text "$2" --argjson color "$3" --arg at "$(date -u +%FT%TZ)" --arg url "${4:-}" \
    '{allowed_mentions: {parse: []}, embeds: [{author: {name: "Speechomania production"}, title: $title, description: $text, color: $color, timestamp: $at} + (if $url == "" then {} else {url: $url} end)]}' > "$BODY"
}

say() {
  jq -n --arg text "$1" '{allowed_mentions: {parse: []}, content: $text}' > "$BODY"
  send POST "?wait=true" >/dev/null || true
}

sent() {
  case "$1" in 2??) return 0 ;; esac
  printf '%s Discord answered %s\n' "$(date -u +%FT%TZ)" "$1" >&2
  return 1
}

lasted() {
  minutes=$((($1 + 30) / 60))
  if [ "$minutes" -lt 1 ]; then echo "less than a minute"
  elif [ "$minutes" -lt 60 ]; then echo "$minutes min"
  else echo "$((minutes / 60)) h $((minutes % 60)) min"
  fi
}

wrong() {
  key="$1"
  needed="$5"
  [ ! -f "$STATE/$key.open" ] || return 0
  seen=$(($(cat "$STATE/$key.seen" 2>/dev/null || echo 0) + 1))
  echo "$seen" > "$STATE/$key.seen"
  [ "$seen" -ge "$needed" ] || return 0
  card "$2" "$3" "$4"
  sent "$(send POST '?wait=true')" || return 0
  printf '%s %s %s\n' "$(jq -r .id "$REPLY")" "$NOW" "$2" > "$STATE/$key.open"
}

fine() {
  key="$1"
  rm -f "$STATE/$key.seen"
  [ -f "$STATE/$key.open" ] || return 0
  read -r id since title < "$STATE/$key.open"
  after=$(lasted $((NOW - since)))
  card "$2" "~~$title~~
Fixed after $after" "$GREEN"
  code=$(send PATCH "/messages/$id")
  [ "$code" = 404 ] || sent "$code" || return 0
  rm -f "$STATE/$key.open"
  say "🟢 $2 after $after"
}

backed_up() {
  fine "backup-$1" "$2 backup works again"
  say "🟢 $2 backup finished: $3"
  rm -f "$BODY" "$REPLY"
}

backup_failed() {
  (DISCORD_WEBHOOK_URL='' notify "$2 backup FAILED: $3")
  wrong "backup-$1" "$2 backup failed" "$3" "$RED" 1
  rm -f "$BODY" "$REPLY"
}
