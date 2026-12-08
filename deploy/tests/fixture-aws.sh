#!/bin/sh
# Verify optional upload control flow locally; this is not an S3 delivery test.
set -eu
[ "${BACKUP_VALIDATION_ONLY:-}" = 1 ] || exit 90
[ "$1" = s3 ] && [ "$2" = cp ] || exit 91
case "$4" in s3://backup-validation/fixtures/*) ;; *) exit 92;; esac
[ "${BACKUP_TEST_S3_FAIL:-}" != 1 ] || exit 1
mkdir -p /validation/work/remote
cp -- "$3" "/validation/work/remote/$(basename -- "$3")"
