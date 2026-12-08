#!/bin/sh
# Run on the Linux Docker host. No credentials are sourced as shell code or printed.
set -eu
umask 077
script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
env_file=${1:-"$script_dir/../.env.production"}
backup_dir=${2:-/var/backups/jeongchongmu}
project=${COMPOSE_PROJECT_NAME:-jeongchongmu-prod}
retention=${BACKUP_RETENTION_DAYS:-7}
s3_uri=${BACKUP_S3_URI:-}
oci_bucket=${BACKUP_OCI_BUCKET:-}
oci_namespace=${BACKUP_OCI_NAMESPACE:-}
oci_region=${BACKUP_OCI_REGION:-}
oci_prefix=${BACKUP_OCI_PREFIX:-jeongchongmu}
oci_cli=${BACKUP_OCI_CLI:-oci}
fail() { printf '%s\n' "$1" >&2; exit 1; }
case "$retention" in ''|*[!0-9]*) fail 'BACKUP_RETENTION_DAYS must be a positive integer.';; esac
[ "$retention" -ge 1 ] && [ "$retention" -le 3650 ] || fail 'BACKUP_RETENTION_DAYS must be between 1 and 3650.'
[ -f "$env_file" ] || fail 'The private deployment environment file does not exist.'
for command in docker gzip sha256sum flock mktemp find; do command -v "$command" >/dev/null || fail "Required tool missing: $command"; done
if [ -n "$s3_uri" ]; then
  [ -z "$oci_bucket$oci_namespace$oci_region" ] || fail 'Configure only one external backup destination: S3 or OCI.'
  case "$s3_uri" in s3://?*) ;; *) fail 'BACKUP_S3_URI must be an S3 bucket/prefix URI.';; esac
  command -v aws >/dev/null || fail 'Install AWS CLI before enabling off-host S3 backups.'
fi
if [ -n "$oci_bucket$oci_namespace$oci_region" ]; then
  [ -n "$oci_bucket" ] && [ -n "$oci_namespace" ] && [ -n "$oci_region" ] || fail 'Set BACKUP_OCI_BUCKET, BACKUP_OCI_NAMESPACE and BACKUP_OCI_REGION together.'
  case "$oci_prefix" in ''|/*|*/|*[!a-zA-Z0-9_/-]*) fail 'Use a relative OCI object prefix containing letters, digits, underscores, hyphens or slashes.';; esac
  command -v "$oci_cli" >/dev/null || fail 'Install OCI CLI and set BACKUP_OCI_CLI to its executable path.'
fi
mkdir -p -- "$backup_dir"
backup_dir=$(CDPATH= cd -- "$backup_dir" && pwd)
[ "$backup_dir" != / ] || fail 'The backup directory must not be the filesystem root.'
chmod 700 "$backup_dir"
exec 9>"$backup_dir/.backup.lock"
flock -n 9 || fail 'Another database backup is already running.'
stage=$(mktemp -d "$backup_dir/.backup.XXXXXX")
cleanup() { rm -f -- "$stage/dump.sql" "$stage/archive.sql.gz" "$stage/checksum"; rmdir -- "$stage"; }
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
compose() { docker compose --project-name "$project" --env-file "$env_file" -f "$script_dir/compose.yml" "$@"; }
# Capture the dump before compression: a failed mysqldump must not produce a successful archive.
compose exec -T db sh -eu -c '
  export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
  exec mysqldump --user=root --single-transaction --quick --routines --events --triggers \
    --no-tablespaces --set-gtid-purged=OFF --hex-blob --column-statistics=0 "$MYSQL_DATABASE"
' > "$stage/dump.sql"
[ -s "$stage/dump.sql" ] || fail 'The database dump was empty.'
gzip -c "$stage/dump.sql" > "$stage/archive.sql.gz"
gzip -t "$stage/archive.sql.gz"
name="jeongchongmu-$(date -u +%Y%m%dT%H%M%SZ)-$$.sql.gz"
mv -- "$stage/archive.sql.gz" "$backup_dir/$name"
(cd "$backup_dir" && sha256sum "$name") > "$stage/checksum"
mv -- "$stage/checksum" "$backup_dir/$name.sha256"
if [ -n "$s3_uri" ]; then
  # Use an EC2 IAM role; no AWS access keys belong in the repository or arguments.
  aws s3 cp "$backup_dir/$name" "${s3_uri%/}/$name" --only-show-errors --no-progress --sse AES256
  aws s3 cp "$backup_dir/$name.sha256" "${s3_uri%/}/$name.sha256" --only-show-errors --no-progress --sse AES256
  printf '%s\n' 'Off-host S3 copy completed.'
elif [ -n "$oci_bucket" ]; then
  # Instance principals avoid storing personal API keys on the VM.
  # Write-only permissions are sufficient; the VM never deletes remote backups.
  for file in "$name" "$name.sha256"; do
    "$oci_cli" --auth instance_principal --region "$oci_region" os object put \
      --namespace-name "$oci_namespace" --bucket-name "$oci_bucket" \
      --name "$oci_prefix/$file" --file "$backup_dir/$file" \
      --storage-tier Standard --no-multipart --no-overwrite --verify-checksum >/dev/null
  done
  printf '%s\n' 'Off-host OCI Object Storage copy completed (archive and checksum).'
else
  printf '%s\n' 'Local backup only: external storage is not configured.'
fi
# Prune only this application's dated backups, and only after this run succeeded.
find "$backup_dir" -maxdepth 1 -type f -name 'jeongchongmu-*.sql.gz' -mmin "+$((retention * 1440))" -delete
find "$backup_dir" -maxdepth 1 -type f -name 'jeongchongmu-*.sql.gz.sha256' -mmin "+$((retention * 1440))" -delete
printf 'Backup complete: %s\n' "$backup_dir/$name"
