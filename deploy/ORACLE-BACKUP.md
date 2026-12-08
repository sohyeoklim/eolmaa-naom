# Oracle 외부 백업과 복원 시험

대상은 도쿄(`ap-tokyo-1`)의 Ubuntu 22.04 ARM64 서버이며 설치 경로는 `/opt/jeongchongmu`, Compose 프로젝트는 `jeongchongmu-prod`다. 기존 systemd 백업 타이머를 유지하면서 같은 덤프와 체크섬을 VM 디스크와 분리된 비공개 Object Storage 버킷에 보관한다. 같은 Oracle 계정·리전 안의 외부 보관이므로 계정·리전 전체 장애까지 분리한 구성은 아니다.

## 1. 비공개 버킷 준비

Oracle 콘솔의 도쿄 리전에서 **스토리지 → 오브젝트 스토리지 → 버킷**으로 들어간다.

- 이름: `jeongchongmu-db-backups`
- 버킷 범위: `NAMESPACE`
- 기본 스토리지 계층: `Standard`
- 공개 접근: 사용하지 않음(`NoPublicAccess`)
- 자동 계층화·버전 관리: 초기에는 사용하지 않음
- 암호화: Oracle 관리 키

버킷의 네임스페이스, 소속 컴파트먼트와 실제 백업 VM의 인스턴스 OCID를 확인한다. 이 식별자들은 비밀번호나 개인키가 아니다. 데이터 보관 범위·삭제 주기는 정식 운영 정책에 맞춰 별도 확정한다. 현재 개발 테스트의 외부 보관 기준은 30일이다. 무료 한도는 계정의 다른 Object Storage 사용량과 합산하므로 콘솔의 사용량도 확인한다.

## 2. VM의 인스턴스 인증 권한

IAM에서 기본 도메인에 `jeongchongmu-backup-vm` 동적 그룹을 만들고 아래 일치 규칙에 실제 VM OCID를 넣는다.

```text
instance.id = '실제_인스턴스_OCID'
```

IAM 정책에서 버킷이 있는 컴파트먼트에 아래 권한을 부여한다. `BACKUP_COMPARTMENT`는 실제 컴파트먼트 이름으로 바꾼다. 버킷이 루트 컴파트먼트에 있으면 `in compartment BACKUP_COMPARTMENT` 대신 `in tenancy`를 사용한다. 기본 도메인 외에 그룹을 생성했다면 정책의 그룹 이름에도 해당 도메인을 지정한다.

```text
Allow dynamic-group jeongchongmu-backup-vm to manage objects in compartment BACKUP_COMPARTMENT where all {target.bucket.name='jeongchongmu-db-backups', any {request.permission='OBJECT_CREATE', request.permission='OBJECT_READ', request.permission='OBJECT_INSPECT'}}
```

새 백업 쓰기와 복원 시험용 다운로드만 허용한다. VM에는 기존 객체 덮어쓰기·삭제 권한을 부여하지 않는다. OCI CLI는 `--auth instance_principal`을 사용하므로 개인 API 키나 고객 비밀 키를 설치하지 않는다. IAM 변경 반영에는 시간이 걸릴 수 있다.

## 3. CLI와 업데이트된 스크립트 설치

PC PowerShell, 저장소 루트에서 실행한다. 개인키 파일 경로를 바꾸며 키 본문을 명령에 넣지 않는다.

```powershell
$sshKey = 'C:\실제경로\받은키.key'
scp -i $sshKey deploy/backup-db.sh deploy/restore-db.sh deploy/restore-drill.sh ubuntu@141.147.160.166:/opt/jeongchongmu/deploy/
```

서버 SSH 터미널에서 CLI를 독립 Python 가상환경에 설치한다. 패키지 다운로드는 서버에서 수행한다.

```sh
sudo apt-get update
sudo apt-get install -y python3-venv
sudo python3 -m venv /opt/oci-cli
sudo /opt/oci-cli/bin/pip install oci-cli
sudo /opt/oci-cli/bin/oci --version
```

## 4. 기존 타이머에 외부 전송 연결

```sh
sudo sh -c 'umask 077; touch /etc/jeongchongmu-backup.env; chmod 600 /etc/jeongchongmu-backup.env'
sudo nano /etc/jeongchongmu-backup.env
```

이미 파일이 있으면 기존 내용을 유지하면서 편집한다. 다음 내용을 넣고 실제 네임스페이스로 바꾼다. 기존 `BACKUP_S3_URI`가 있다면 OCI 설정과 동시에 사용하지 않는다.

```text
BACKUP_OCI_CLI=/opt/oci-cli/bin/oci
BACKUP_OCI_BUCKET=jeongchongmu-db-backups
BACKUP_OCI_NAMESPACE=실제_네임스페이스
BACKUP_OCI_REGION=ap-tokyo-1
BACKUP_OCI_PREFIX=jeongchongmu
BACKUP_RETENTION_DAYS=7
```

기존 서비스에 `EnvironmentFile=-/etc/jeongchongmu-backup.env`가 있으므로 서비스·타이머를 새로 만들 필요가 없다. 환경 파일만 바꾼 경우 `daemon-reload`도 필요하지 않다.

```sh
sudo systemctl start jeongchongmu-backup.service
sudo journalctl -u jeongchongmu-backup.service -n 25 --no-pager
```

`Off-host OCI Object Storage copy completed (archive and checksum).`과 `Backup complete:`를 모두 확인한다. 버킷의 `jeongchongmu/` 아래에 같은 이름의 `.sql.gz`와 `.sql.gz.sha256`가 있어야 한다. 둘 중 하나라도 전송에 실패하면 서비스는 실패하며 기존 로컬 백업을 정리하지 않는다. 서비스 실패를 외부 알림으로 전송하는 기능은 별도 운영 작업이다.

## 5. 외부 객체의 보관 기간

Object Storage 수명주기 정책은 로컬 7일 설정과 별개다. 수명주기 기능을 쓰려면 Object Storage 서비스에도 권한이 필요하다. 버킷 소속 컴파트먼트와 기본 버킷 이름을 확인한 뒤 루트 컴파트먼트에 정책을 만든다. 루트 버킷이면 위와 같이 `in tenancy`를 사용한다.

```text
Allow service objectstorage-ap-tokyo-1 to manage object-family in compartment BACKUP_COMPARTMENT where all {target.bucket.name='jeongchongmu-db-backups', any {request.permission='BUCKET_INSPECT', request.permission='BUCKET_READ', request.permission='OBJECT_INSPECT', request.permission='OBJECT_DELETE'}}
```

전용 버킷의 수명주기 규칙에서 객체 이름 접두사를 `jeongchongmu/`, 작업은 **삭제**, 기준은 **30일**로 설정한다. 이 정책은 기간이 지난 백업과 체크섬을 삭제한다. Archive 계층 전환은 사용하지 않는다. 보관 잠금과 객체 버전 관리는 이 절차에 포함하지 않는다. 버전 관리를 나중에 켜면 이전 버전 보관·삭제 규칙도 함께 설계한다.

## 6. Object Storage에서 다시 내려받기

서버의 백업 원본이 아닌 **버킷에 저장된 객체**를 내려받아 시험한다. 아래 네임스페이스와 파일 이름을 실제 값으로 바꾼다. 파일 이름은 `Backup complete:`와 버킷 목록에서 확인한다.

```sh
backupNamespace='실제_네임스페이스'
backupName='jeongchongmu-실제시각-실제PID.sql.gz'
sudo install -d -m 700 /var/backups/jeongchongmu-download

sudo /opt/oci-cli/bin/oci --auth instance_principal --region ap-tokyo-1 os object get \
  --namespace-name "$backupNamespace" --bucket-name jeongchongmu-db-backups \
  --name "jeongchongmu/$backupName" --file "/var/backups/jeongchongmu-download/$backupName"

sudo /opt/oci-cli/bin/oci --auth instance_principal --region ap-tokyo-1 os object get \
  --namespace-name "$backupNamespace" --bucket-name jeongchongmu-db-backups \
  --name "jeongchongmu/$backupName.sha256" --file "/var/backups/jeongchongmu-download/$backupName.sha256"
```

실제 장애로 VM을 잃었다면 새 VM을 동적 그룹에 추가하거나, 운영자가 별도 권한으로 백업을 내려받는 절차가 필요하다. 기존 VM에 종속된 인증 정보가 있어야만 복구 가능한 상태로 두지 않는다.

## 7. 운영 DB와 분리한 복원 시험

```sh
cd /opt/jeongchongmu
sudo sh deploy/restore-drill.sh "/var/backups/jeongchongmu-download/$backupName"
```

이 명령은 SHA-256과 gzip을 확인한 뒤, 임시 비밀번호·무작위 이름·별도 볼륨을 사용하는 MySQL 8.4 컨테이너에 복원한다. 외부 포트와 네트워크를 열지 않고 운영 `.env.production`이나 운영 볼륨을 읽지 않는다. 최대 메모리는 1GiB이며 서버의 디스크와 메모리 여유를 사용한다. API와 기존 DB를 중지하지 않는다.

복원 후 필수 테이블, 실패한 Flyway 이력, 원장 JSON과 현재 revision 연결, 테이블 무결성을 확인한다. 성공 보고에는 회원 수·현재 원장 수·모임 수·지출 수·개인 가계부 건수와 합계만 포함하며 이름·이메일·원장 본문은 출력하지 않는다. 이 수치를 백업 시점의 앱 기록과 대조한다. 공유 모임을 여러 계정의 원장으로 보관하는 경우에는 모임·지출 수가 원장별로 중복 집계될 수 있다.

```text
latest_flyway_version    34
active_users            ...
local_accounts          ...
latest_account_records  ...
groups_in_latest_records ...
expenses_in_latest_records ...
personal_ledger_entries ...
personal_ledger_expense_sum ...
personal_ledger_income_sum ...
Restored ... application tables; integrity and account revision checks passed.
Restore drill passed; disposable MySQL and its volume removed.
```

성공·실패 모두 이 실행이 만든 임시 MySQL과 전용 볼륨을 정리한다. 정리 전 무작위 소유 라벨을 확인하며 기존 이름 충돌 시에는 기존 자원을 삭제하지 않고 중단한다. 강제 종료나 Docker 자체 장애 시에는 임시 자원이 남을 수 있다. 내려받은 두 파일은 자동 타이머의 보관 정리 대상이 아니므로 시험 증거를 기록한 뒤 명시적인 해당 파일 경로만 정리한다.

이 결과는 백업 다운로드·스키마·데이터 복원과 요약 수치 확인이다. 새 API 서버의 기동, 실제 사용자 로그인과 친구·공유 모임 권한, DNS 전환까지 완료한 전체 장애 복구 훈련과는 구분한다.

## 개발 검증

```sh
node --test deploy/tests/backup-oci.test.cjs
```

이 검사는 OCI/S3/Docker 전송 어댑터로 업로드 성공·실패, 체크섬 파일 전송 실패 시 로컬 보관, 설정 오류 사전 거부, 손상 백업 거부와 기존 자원 보존을 확인한다. Windows에서는 설치된 Git Bash를 사용한다. 실제 Object Storage 전달이나 MySQL import를 대신하지 않는다.

[백업 안내](BACKUP.md)의 Docker 전용 fixture는 실제 MySQL 8.4 덤프·복원을 수행하고 OCI/S3 전송은 격리 어댑터로 검사한다. `restore-drill.sh`를 배포 서버에서 실행해야 실제 앱 백업의 복원 결과를 얻을 수 있다.

## 공식 자료

- [비공개 버킷 생성](https://docs.oracle.com/en-us/iaas/Content/Object/Tasks/managingbuckets_topic-To_create_a_bucket.htm)
- [인스턴스 인증과 동적 그룹](https://docs.oracle.com/en-us/iaas/Content/Identity/Tasks/callingservicesfrominstances.htm)
- [OCI CLI 설치](https://docs.oracle.com/en-us/iaas/Content/API/SDKDocs/climanualinst.htm)
- [Object Storage 업로드](https://docs.oracle.com/en-us/iaas/tools/oci-cli/latest/oci_cli_docs/cmdref/os/object/put.html)
- [객체 수명주기 정책](https://docs.oracle.com/en-us/iaas/Content/Object/Tasks/usinglifecyclepolicies.htm)
