#!/bin/sh
set -eu
[ "${BACKUP_VALIDATION_ONLY:-}" = 1 ] || { echo 'Disposable fixture only.' >&2; exit 1; }
export PATH="/validation/bin:$PATH"
export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
env_file=/validation/fixture.env
work=/validation/work
mkdir -p "$work/backups"
export COMPOSE_PROJECT_NAME=jc-backup-validation-source
query() { mysql --user=root --batch --skip-column-names "$@"; }
check() { printf 'PASS %s\n' "$1"; }
count_backups() { find "$work/backups" -maxdepth 1 -name 'jeongchongmu-*.sql.gz' | wc -l; }
query <<'SQL'
CREATE DATABASE jc_backup_validation_target CHARACTER SET utf8mb4;
USE jc_backup_validation_source;
CREATE TABLE expense_fixture(id BIGINT PRIMARY KEY, label VARCHAR(100), amount BIGINT, detail JSON, attachment VARBINARY(20), optional_value VARCHAR(20)) ENGINE=InnoDB;
INSERT INTO expense_fixture VALUES (1,'정총무 여행',13501,'{"currency":"USD","minorAmount":1000}',X'000102FF',NULL),(2,'공동 비용',12151,'{"member":"가람"}',X'00FF','');
CREATE VIEW fixture_totals AS SELECT SUM(amount) AS total FROM expense_fixture;
CREATE PROCEDURE fixture_total() SELECT SUM(amount) AS total FROM expense_fixture;
CREATE TRIGGER fixture_amount BEFORE INSERT ON expense_fixture FOR EACH ROW SET NEW.amount=ABS(NEW.amount);
CREATE EVENT fixture_event ON SCHEDULE EVERY 1 DAY DISABLE DO SELECT 1;
SQL
fingerprint() { query --database="$1" --execute="SELECT SHA2(GROUP_CONCAT(CONCAT_WS('|',id,label,amount,detail,HEX(attachment),COALESCE(optional_value,'NULL')) ORDER BY id),256) FROM expense_fixture"; }
original=$(fingerprint jc_backup_validation_source)
sh /validation/deploy/backup-db.sh "$env_file" "$work/backups" > "$work/backup.log"
archive=$(find "$work/backups" -maxdepth 1 -name 'jeongchongmu-*.sql.gz' | head -n 1)
[ -s "$archive" ] && [ -s "$archive.sha256" ]
check 'MySQL 8.4 dump, gzip archive and checksum created'
before=$(count_backups)
if MYSQL_ROOT_PASSWORD=deliberately-wrong sh /validation/deploy/backup-db.sh "$env_file" "$work/backups" > "$work/expected-failure.log" 2>&1; then exit 1; fi
[ "$(count_backups)" = "$before" ]
[ -z "$(find "$work/backups" -maxdepth 1 -type d -name '.backup.*')" ]
check 'Failed mysqldump produces no archive and cleans temporary SQL'
(
  flock -x 9
  touch "$work/lock-ready"
  sleep 3
) 9>"$work/backups/.backup.lock" &
lock_pid=$!
while [ ! -f "$work/lock-ready" ]; do sleep 0.1; done
if sh /validation/deploy/backup-db.sh "$env_file" "$work/backups" > "$work/expected-failure.log" 2>&1; then exit 1; fi
wait "$lock_pid"
check 'Concurrent backup is rejected by a real file lock'
if sh /validation/deploy/restore-db.sh "$env_file" "$archive" > "$work/expected-failure.log" 2>&1; then exit 1; fi
[ "$(fingerprint jc_backup_validation_source)" = "$original" ]
check 'Restore refuses a non-empty source database without changing data'
export COMPOSE_PROJECT_NAME=jc-backup-validation-target
cp "$archive" "$work/tampered.sql.gz"
printf 'tampered\n' >> "$work/tampered.sql.gz"
read -r hash ignored < "$archive.sha256"
printf '%s  tampered.sql.gz\n' "$hash" > "$work/tampered.sql.gz.sha256"
if sh /validation/deploy/restore-db.sh "$env_file" "$work/tampered.sql.gz" > "$work/expected-failure.log" 2>&1; then exit 1; fi
[ "$(query --execute="SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='jc_backup_validation_target'")" = 0 ]
check 'Checksum mismatch refuses restore before any database write'
if BACKUP_TEST_API_RUNNING=1 sh /validation/deploy/restore-db.sh "$env_file" "$archive" > "$work/expected-failure.log" 2>&1; then exit 1; fi
check 'Restore refuses a running API'
sh /validation/deploy/restore-db.sh "$env_file" "$archive"
[ "$(fingerprint jc_backup_validation_target)" = "$original" ]
[ "$(query --database=jc_backup_validation_target --execute='SELECT total FROM fixture_totals')" = 25652 ]
[ "$(query --database=jc_backup_validation_target --execute='CALL fixture_total()')" = 25652 ]
[ "$(query --execute="SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_schema='jc_backup_validation_target'")" = 1 ]
[ "$(query --execute="SELECT COUNT(*) FROM information_schema.events WHERE event_schema='jc_backup_validation_target'")" = 1 ]
query --database=jc_backup_validation_target --execute="INSERT INTO expense_fixture(id,label,amount) VALUES(3,'복원 후 쓰기',-7)"
[ "$(query --database=jc_backup_validation_target --execute='SELECT amount FROM expense_fixture WHERE id=3')" = 7 ]
check 'Rows, Korean text, JSON, binary, NULL, view, routine, trigger and event restored'
export COMPOSE_PROJECT_NAME=jc-backup-validation-source
touch "$work/backups/jeongchongmu-old.sql.gz" "$work/backups/jeongchongmu-old.sql.gz.sha256" "$work/backups/unrelated.sql.gz"
touch -t 202001010000 "$work/backups/jeongchongmu-old.sql.gz" "$work/backups/jeongchongmu-old.sql.gz.sha256" "$work/backups/unrelated.sql.gz"
BACKUP_S3_URI=s3://backup-validation/fixtures sh /validation/deploy/backup-db.sh "$env_file" "$work/backups" > "$work/backup.log"
[ "$(find "$work/remote" -type f | wc -l)" -eq 2 ]
[ ! -f "$work/backups/jeongchongmu-old.sql.gz" ] && [ -f "$work/backups/unrelated.sql.gz" ]
check 'Optional upload adapter receives archive/checksum and retention preserves unrelated files'
touch "$work/backups/jeongchongmu-old.sql.gz"
touch -t 202001010000 "$work/backups/jeongchongmu-old.sql.gz"
if BACKUP_TEST_S3_FAIL=1 BACKUP_S3_URI=s3://backup-validation/fixtures sh /validation/deploy/backup-db.sh "$env_file" "$work/backups" > "$work/expected-failure.log" 2>&1; then exit 1; fi
[ -f "$work/backups/jeongchongmu-old.sql.gz" ]
check 'Upload failure is reported and prevents pruning older backups'
BACKUP_OCI_BUCKET=fixtures BACKUP_OCI_NAMESPACE=backup-validation BACKUP_OCI_REGION=ap-tokyo-1 \
  sh /validation/deploy/backup-db.sh "$env_file" "$work/backups" > "$work/backup.log"
[ "$(find "$work/oci-remote" -type f | wc -l)" -eq 2 ]
check 'OCI adapter receives archive and checksum with instance authentication, checksum verification and no overwrite'
touch "$work/backups/jeongchongmu-old.sql.gz"
touch -t 202001010000 "$work/backups/jeongchongmu-old.sql.gz"
if BACKUP_TEST_OCI_CHECKSUM_FAIL=1 BACKUP_OCI_BUCKET=fixtures BACKUP_OCI_NAMESPACE=backup-validation BACKUP_OCI_REGION=ap-tokyo-1 \
  sh /validation/deploy/backup-db.sh "$env_file" "$work/backups" > "$work/expected-failure.log" 2>&1; then exit 1; fi
[ -f "$work/backups/jeongchongmu-old.sql.gz" ]
check 'Failure to upload the OCI checksum prevents pruning local backups'
before=$(count_backups)
if BACKUP_S3_URI=s3://backup-validation/fixtures BACKUP_OCI_BUCKET=fixtures BACKUP_OCI_NAMESPACE=backup-validation BACKUP_OCI_REGION=ap-tokyo-1 \
  sh /validation/deploy/backup-db.sh "$env_file" "$work/backups" > "$work/expected-failure.log" 2>&1; then exit 1; fi
[ "$(count_backups)" = "$before" ]
check 'Ambiguous S3 and OCI destination configuration is rejected before dumping'
printf '%s\n' 'Passed 12 checks; MySQL and file operations are real. Docker/S3/OCI transport uses isolated test adapters.'
