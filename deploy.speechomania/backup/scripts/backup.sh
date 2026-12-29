#!/bin/sh
. "$(dirname "$0")/common.sh"
TYPE="${1:?usage: backup.sh full|diff}"
if pgbackrest --type="$TYPE" backup; then
  backed_up "$TYPE" "Database ($TYPE)" "stored in the backup bucket"
  ok "$TYPE backup finished"
else
  backup_failed "$TYPE" "Database ($TYPE)" "pgBackRest stopped. See /var/log/speechomania/backup.log."
  fail "$TYPE backup failed"
fi
