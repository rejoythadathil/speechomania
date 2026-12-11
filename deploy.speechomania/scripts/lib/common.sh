set -eu

DEPLOY_DIR="${DEPLOY_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
ENV_FILE="$DEPLOY_DIR/.env"
API_DIR="${API_DIR:-/opt/speechomania/api.speechomania}"

SERVICES="api:api: app:static: www:static: logs:proxy:DOZZLE_PORT stats:proxy:BESZEL_PORT"

info() { printf '\033[1;34m→ %s\033[0m\n' "$*"; }
ok() { printf '\033[1;32m✓ %s\033[0m\n' "$*"; }
fail() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

require_root() {
  [ "$(id -u)" -eq 0 ] || fail "Run as root (sudo)."
}

load_env() {
  [ -f "$ENV_FILE" ] || fail "Missing $ENV_FILE. Run scripts/setup.sh first."
  set -a
  . "$ENV_FILE"
  set +a
  if [ "${SINGLE_HOST:-0}" = 1 ]; then
    SERVICES="site:single:"
    APP_FQDN="$BASE_DOMAIN"
  else
    APP_FQDN="app.$BASE_DOMAIN"
  fi
}

notify() {
  message="[speechomania $(hostname -s)] $*"
  stamp="${ALERT_STATE_DIR:-/var/lib/speechomania/alerts}/$(printf '%s' "$*" | cksum | cut -d' ' -f1)"
  if [ -f "$stamp" ] && [ -z "$(find "$stamp" -mmin +360 2>/dev/null)" ]; then return 0; fi
  mkdir -p "${stamp%/*}" 2>/dev/null && touch "$stamp" 2>/dev/null || true
  if [ -n "${DISCORD_WEBHOOK_URL:-}" ]; then
    curl -fsS -H 'content-type: application/json' -d "{\"content\":\"$message\"}" "$DISCORD_WEBHOOK_URL" >/dev/null || true
  fi
  if [ -n "${ALERT_EMAIL:-}" ] && [ -n "${SMTP_URL:-}" ]; then
    printf 'From: %s\r\nTo: %s\r\nSubject: %s\r\n\r\n%s\r\n' "${SMTP_FROM:-$SMTP_USER}" "$ALERT_EMAIL" "$message" "$message" \
      | curl -fsS --max-time 20 --url "$SMTP_URL" --user "${SMTP_USER:-}:${SMTP_PASSWORD:-}" \
        --mail-from "${SMTP_FROM:-$SMTP_USER}" --mail-rcpt "$ALERT_EMAIL" --upload-file - >/dev/null || true
  fi
}

compose() {
  stack="$1"
  shift
  docker compose --project-directory "$DEPLOY_DIR/$stack" --env-file "$ENV_FILE" "$@"
}
