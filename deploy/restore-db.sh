#!/bin/sh
# Restore trusted application backups into an EMPTY database with the API stopped.
set -eu
umask 077
script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
env_file=${1:-}
archive=${2:-}
project=${COMPOSE_PROJECT_NAME:-jeongchongmu-prod}
fail() { printf '%s\n' "$1" >&2; exit 1; }
[ -f "$env_file" ] && [ -f "$archive" ] || fail 'Usage: sh deploy/restore-db.sh <private-env-file> <backup.sql.gz>'
[ -f "$archive.sha256" ] || fail 'The backup checksum file is required.'
for command in docker gzip sha256sum mktemp; do command -v "$command" >/dev/null || fail "Required tool missing: $command"; done
read -r expected filename < "$archive.sha256"
[ "$filename" = "$(basename -- "$archive")" ] || fail 'The checksum filename does not match the backup.'
[ "${#expected}" -eq 64 ] || fail 'Invalid checksum format.'
case "$expected" in *[!0-9a-f]*) fail 'Invalid checksum format.';; esac
actual=$(sha256sum "$archive")
[ "${actual%% *}" = "$expected" ] || fail 'Backup checksum mismatch; nothing was restored.'
gzip -t "$archive"
compose() { docker compose --project-name "$project" --env-file "$env_file" -f "$script_dir/compose.yml" "$@"; }
[ -z "$(compose ps --status running -q api)" ] || fail 'Stop the API before restoring the database.'
tables=$(compose exec -T db sh -eu -c '
  export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
  exec mysql --user=root --batch --skip-column-names --database="$MYSQL_DATABASE" \
    --execute="SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()"
')
[ "$tables" = 0 ] || fail 'Refusing to overwrite a non-empty database. Restore to a new empty database/volume.'
sql=$(mktemp "${TMPDIR:-/tmp}/jeongchongmu-restore.XXXXXX")
trap 'rm -f -- "$sql"' EXIT
trap 'exit 1' HUP INT TERM
gzip -dc "$archive" > "$sql"
compose exec -T db sh -eu -c '
  export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
  exec mysql --user=root --database="$MYSQL_DATABASE"
' < "$sql"
printf '%s\n' 'Database import completed. Verify data and start the API before returning traffic.'
