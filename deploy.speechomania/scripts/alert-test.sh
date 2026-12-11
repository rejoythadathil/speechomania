#!/bin/sh
. "$(dirname "$0")/lib/common.sh"
load_env
[ -n "${ALERT_EMAIL:-}${DISCORD_WEBHOOK_URL:-}" ] || fail "Set ALERT_EMAIL and SMTP_URL (or DISCORD_WEBHOOK_URL) in $ENV_FILE first"
ALERT_STATE_DIR=$(mktemp -d) notify "Test alert from alert-test.sh at $(date -u +%H:%M) UTC"
ok "test alert sent to ${ALERT_EMAIL:-Discord}"
