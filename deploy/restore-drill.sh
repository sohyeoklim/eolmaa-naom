#!/bin/sh
# Restore a trusted Jeongchongmu dump into an isolated, disposable MySQL.
# This command never reads the production environment or mounts a production volume.
set -eu
umask 077
fail() { printf '%s\n' "$1" >&2; exit 1; }
archive=${1:-}
[ -n "$archive" ] && [ -f "$archive" ] && [ -f "$archive.sha256" ] || fail 'Usage: sudo sh deploy/restore-drill.sh /private/path/backup.sql.gz (with matching .sha256)'
for command in docker gzip sha256sum mktemp od tr awk; do command -v "$command" >/dev/null || fail "Required tool missing: $command"; done
read -r expected filename < "$archive.sha256"
[ "$filename" = "$(basename -- "$archive")" ] || fail 'Checksum filename does not match the archive.'
[ "${#expected}" -eq 64 ] || fail 'Invalid checksum format.'
case "$expected" in *[!0-9a-f]*) fail 'Invalid checksum format.';; esac
actual=$(sha256sum "$archive")
[ "${actual%% *}" = "$expected" ] || fail 'Checksum mismatch; no MySQL was started.'
gzip -t "$archive"

work=$(mktemp -d "${TMPDIR:-/tmp}/jc-restore-drill.XXXXXX")
token=${work##*.}
container="jc-restore-drill-$token"
volume="$container-data"
label=kr.jeongchongmu.restore-drill
resources_checked=0
cleanup() {
  result=$?
  trap - EXIT HUP INT TERM
  # Cleanup only resources carrying this invocation's private random label.
  owner=$(docker container inspect --format '{{index .Config.Labels "kr.jeongchongmu.restore-drill"}}' "$container" 2>/dev/null || true)
  if [ "$resources_checked" = 1 ] && [ "$owner" = "$token" ]; then
    docker container rm --force "$container" >/dev/null || result=1
  fi
  owner=$(docker volume inspect --format '{{index .Labels "kr.jeongchongmu.restore-drill"}}' "$volume" 2>/dev/null || true)
  if [ "$resources_checked" = 1 ] && [ "$owner" = "$token" ]; then
    docker volume rm "$volume" >/dev/null || result=1
  fi
  rm -f -- "$work/database.env" "$work/dump.sql" "$work/checks.sql" "$work/checks.tsv"
  rmdir -- "$work" || result=1
  [ "$result" -ne 0 ] || printf '%s\n' 'Restore drill passed; disposable MySQL and its volume removed.'
  exit "$result"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
if docker container inspect "$container" >/dev/null 2>&1 || docker volume inspect "$volume" >/dev/null 2>&1; then
  fail 'Disposable resource name already exists. Retry with a fresh invocation.'
fi
resources_checked=1
secret=$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')
[ "${#secret}" -eq 64 ] || fail 'Unable to generate a disposable database password.'
printf 'MYSQL_ROOT_PASSWORD=%s\nMYSQL_DATABASE=jeongchongmu\n' "$secret" > "$work/database.env"
unset secret
gzip -dc "$archive" > "$work/dump.sql"
docker volume create --label "$label=$token" "$volume" >/dev/null
docker run --detach --name "$container" --label "$label=$token" \
  --network none --memory 1g --env-file "$work/database.env" \
  --mount "type=volume,source=$volume,target=/var/lib/mysql" \
  mysql:8.4 --event-scheduler=OFF --skip-log-bin >/dev/null
query() {
  # The image's temporary initialization server disables TCP. Waiting on TCP
  # prevents importing just before that temporary server shuts down.
  docker exec -i "$container" sh -eu -c '
    export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
    exec mysql --protocol=TCP --host=127.0.0.1 --user=root --batch --skip-column-names --database="$MYSQL_DATABASE" "$@"
  ' sh "$@"
}
attempt=0
until query --execute='SELECT 1' >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 120 ] || fail 'Disposable MySQL did not become ready within 4 minutes.'
  sleep 2
done
[ "$(query --execute="SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()")" = 0 ] || fail 'Disposable database is unexpectedly non-empty.'
query < "$work/dump.sql"

# Validate application schema and versioned account records without printing PII.
[ "$(query --execute="SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('user','local_account','account_data','account_data_head','legal_document','user_consent','personal_ledger_entry','flyway_schema_history')")" = 8 ] || fail 'Required application tables were not restored.'
[ "$(query --execute='SELECT COUNT(*) FROM flyway_schema_history WHERE success=FALSE')" = 0 ] || fail 'The backup contains a failed migration.'
[ "$(query --execute='SELECT COUNT(*) FROM account_data WHERE JSON_VALID(payload)=0')" = 0 ] || fail 'Invalid account JSON in restored records.'
[ "$(query --execute='SELECT COUNT(*) FROM account_data_head h LEFT JOIN account_data d ON d.user_id=h.user_id AND d.revision=h.revision WHERE h.revision>0 AND d.user_id IS NULL')" = 0 ] || fail 'Account heads are missing their corresponding saved revisions.'
query --execute="SELECT CONCAT('CHECK TABLE \`',REPLACE(TABLE_NAME,'\`','\`\`'),'\` QUICK;') FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE'" > "$work/checks.sql"
query < "$work/checks.sql" > "$work/checks.tsv"
tables=$(query --execute="SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE'")
awk -F '\t' -v expected="$tables" '$3=="status" && $4=="OK" {ok++} $3=="error" {bad=1} END {exit (bad || ok!=expected)}' "$work/checks.tsv" || fail 'Restored table integrity check failed.'
query <<'SQL'
SELECT 'latest_flyway_version',MAX(CAST(version AS UNSIGNED)) FROM flyway_schema_history WHERE success=TRUE;
SELECT 'active_users',COUNT(*) FROM `user` WHERE deleted_at IS NULL;
SELECT 'local_accounts',COUNT(*) FROM local_account;
SELECT 'latest_account_records',COUNT(*) FROM account_data_head WHERE revision>0;
SELECT 'groups_in_latest_records',COALESCE(SUM(JSON_LENGTH(JSON_EXTRACT(d.payload,'$.events'))),0) FROM account_data d JOIN account_data_head h ON h.user_id=d.user_id AND h.revision=d.revision;
SELECT 'expenses_in_latest_records',COALESCE(SUM(JSON_LENGTH(JSON_EXTRACT(d.payload,'$.events[*].expenses[*]'))),0) FROM account_data d JOIN account_data_head h ON h.user_id=d.user_id AND h.revision=d.revision;
SELECT 'personal_ledger_entries',COUNT(*) FROM personal_ledger_entry WHERE deleted_at IS NULL;
SELECT 'personal_ledger_expense_sum',COALESCE(SUM(amount),0) FROM personal_ledger_entry WHERE kind='expense' AND deleted_at IS NULL;
SELECT 'personal_ledger_income_sum',COALESCE(SUM(amount),0) FROM personal_ledger_entry WHERE kind='income' AND deleted_at IS NULL;
SQL
printf 'Restored %s application tables; integrity and account revision checks passed.\n' "$tables"
