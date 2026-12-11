#!/bin/sh
. "$(dirname "$0")/common.sh"
USED=$(df -P / | awk 'NR==2 {print $5}' | tr -dc '0-9')
[ "${USED:-0}" -lt 80 ] || notify "Disk is ${USED}% full"
if backup_configured; then
  pgbackrest check >/dev/null 2>&1 || notify "WAL archiving check FAILED"
else
  WAITING=$(docker exec speechomania-db sh -c 'ls "$PGDATA/pg_wal/archive_status" 2>/dev/null | grep -c ready || true' 2>/dev/null)
  [ "${WAITING:-0}" -lt "${WAL_WAITING_ALERT:-500}" ] || notify "$WAITING WAL files are waiting for a backup bucket and filling the disk"
fi
curl -fsS -o /dev/null --max-time 5 http://127.0.0.1:4001/health || notify "api-1 health check failed"
curl -fsS -o /dev/null --max-time 5 http://127.0.0.1:4002/health || notify "api-2 health check failed"
