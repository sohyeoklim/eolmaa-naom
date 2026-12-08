#!/bin/sh
# Transport adapter only. No actual Oracle request is made by this fixture.
set -eu
[ "${BACKUP_VALIDATION_ONLY:-}" = 1 ] || exit 90
[ "$1" = --auth ] && [ "$2" = instance_principal ] || exit 91
[ "$3" = --region ] && [ "$4" = ap-tokyo-1 ] || exit 92
shift 4
[ "$1 $2 $3" = 'os object put' ] || exit 93
shift 3
file= name= namespace= bucket= verified=0 immutable=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --namespace-name) namespace=$2; shift 2;;
    --bucket-name) bucket=$2; shift 2;;
    --name) name=$2; shift 2;;
    --file) file=$2; shift 2;;
    --storage-tier) [ "$2" = Standard ]; shift 2;;
    --no-multipart) shift;;
    --no-overwrite) immutable=1; shift;;
    --verify-checksum) verified=1; shift;;
    *) exit 94;;
  esac
done
[ "$namespace" = backup-validation ] && [ "$bucket" = fixtures ] || exit 95
[ "$verified$immutable" = 11 ] && [ -f "$file" ] || exit 96
case "$name" in jeongchongmu/jeongchongmu-*.sql.gz|jeongchongmu/jeongchongmu-*.sql.gz.sha256) ;; *) exit 97;; esac
[ "${BACKUP_TEST_OCI_FAIL:-}" != 1 ] || exit 1
if [ "${BACKUP_TEST_OCI_CHECKSUM_FAIL:-}" = 1 ]; then
  case "$name" in *.sha256) exit 1;; esac
fi
mkdir -p /validation/work/oci-remote
cp -- "$file" "/validation/work/oci-remote/$(basename -- "$file")"
