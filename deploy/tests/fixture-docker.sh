#!/bin/sh
# Test adapter: run real MySQL client processes against the fixture's local databases.
# The integration container never receives a host Docker socket or production credentials.
set -eu
[ "${BACKUP_VALIDATION_ONLY:-}" = 1 ] || exit 90
[ "$1" = compose ] || exit 91
shift
[ "$1" = --project-name ] || exit 92
project=$2; shift 2
[ "$1" = --env-file ] && [ -f "$2" ] || exit 93
shift 2
[ "$1" = -f ] && [ -f "$2" ] || exit 94
shift 2
case "$project" in
  jc-backup-validation-source) export MYSQL_DATABASE=jc_backup_validation_source;;
  jc-backup-validation-target) export MYSQL_DATABASE=jc_backup_validation_target;;
  *) exit 95;;
esac
if [ "$1" = ps ]; then
  [ "$*" = 'ps --status running -q api' ] || exit 96
  if [ "${BACKUP_TEST_API_RUNNING:-}" = 1 ]; then printf '%s\n' fixture-api; fi
  exit 0
fi
[ "$1" = exec ] && [ "$2" = -T ] && [ "$3" = db ] || exit 97
shift 3
exec "$@"
