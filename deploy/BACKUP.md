# MySQL 백업·빈 DB 복원

Oracle 서버에서는 [Oracle 외부 백업과 복원 시험](ORACLE-BACKUP.md)에 따라 비공개 Object Storage와 인스턴스 인증을 사용한다. `BACKUP_OCI_BUCKET`·`BACKUP_OCI_NAMESPACE`·`BACKUP_OCI_REGION`을 지정하면 기존 타이머가 덤프와 체크섬을 외부로 전송한다. S3 설정과 동시에 지정하지 않는다. `restore-drill.sh`는 외부에서 다시 내려받은 백업을 운영 DB와 분리된 임시 MySQL에 복원·검사한다.

`backup-db.sh`와 `restore-db.sh`는 Linux Docker 호스트에서 실행한다. Compose의 DB 컨테이너 안에서 MySQL 8.4 도구를 사용한다. 서버에 별도 MySQL 클라이언트를 설치하지 않는다. `flock`은 Ubuntu의 `util-linux` 패키지에 포함된다.

## 백업

```sh
cd /opt/jeongchongmu
sudo sh deploy/backup-db.sh /opt/jeongchongmu/.env.production /var/backups/jeongchongmu
```

- 기본 프로젝트 이름은 `jeongchongmu-prod`. 다른 프로젝트는 `COMPOSE_PROJECT_NAME`으로 지정한다. 운영 기동에 사용한 이름과 같아야 한다.
- 비밀번호는 Compose DB 컨테이너 환경에서 읽는다. dotenv를 셸 코드로 실행하거나 비밀번호를 명령 인수/로그에 출력하지 않는다.
- InnoDB의 단일 트랜잭션 덤프에 데이터·스키마·뷰·루틴·이벤트·트리거를 포함한다. DDL/마이그레이션 배포와 백업은 동시에 하지 않는다.
- 덤프 명령 성공 후 gzip으로 압축하고 SHA-256 체크섬을 만든다. SQL 임시 파일은 성공·실패 시 정리하며 동시 백업은 파일 잠금으로 거부한다. 강제 종료/전원 장애로 임시 파일이 남았는지는 운영 점검 때 확인한다.
- 파일은 `jeongchongmu-UTC시각-PID.sql.gz` 및 `.sha256` 쌍이다. 디렉터리 권한은 700, 파일은 600으로 생성한다. 백업에는 개인정보·인증 관련 DB 데이터가 들어 있으므로 비공개로 보관한다.
- 기본 로컬 보관 기간은 7일이며 성공한 백업 뒤에만 이 앱 이름의 오래된 백업을 삭제한다. `BACKUP_RETENTION_DAYS`로 바꿀 수 있다. 운영 보유·파기 정책에 맞게 기간을 확정한다.
- EC2 내부 파일만 있으면 서버/디스크 손실에 대비한 외부 백업이 아니다. 외부 복사와 실제 복원 검증이 필요하다.

## 선택적 S3 복사

AWS CLI v2를 호스트에 설치하고 EC2 IAM 역할에 백업 전용 버킷/prefix의 쓰기·멀티파트 업로드 중단 권한을 부여한다. S3의 퍼블릭 접근을 차단하고 SSE-S3(AES256)와 맞는 버킷 정책을 사용한다. AWS 액세스 키는 코드·셸 인수·운영 환경 템플릿에 넣지 않는다.

```sh
sudo env BACKUP_S3_URI=s3://본인-비공개-백업버킷/jeongchongmu sh deploy/backup-db.sh /opt/jeongchongmu/.env.production /var/backups/jeongchongmu
```

실제 버킷 이름으로 바꾼다. 압축 파일과 체크섬 모두 업로드하며 하나라도 실패하면 작업은 실패하고 기존 로컬 백업을 정리하지 않는다. S3 버전 관리·수명주기(이전 버전 포함)와 삭제 권한은 운영 정책에 맞춰 따로 설정한다. 로컬 기간 설정이 S3 객체를 삭제하지는 않는다. 이 저장소 준비 작업에서는 실제 AWS 업로드나 버킷 정책을 검증하지 않았다.

## 자동 실행

예제 서비스는 `/opt/jeongchongmu` 설치를 기준으로 매일 UTC 03:15 이후 15분 이내에 실행한다. KST 기준 12:15 이후다. 경로가 다르면 서비스 파일의 경로도 바꾼다.

```sh
sudo install -m 644 deploy/systemd/jeongchongmu-backup.service /etc/systemd/system/
sudo install -m 644 deploy/systemd/jeongchongmu-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start jeongchongmu-backup.service
sudo systemctl enable --now jeongchongmu-backup.timer
sudo systemctl list-timers jeongchongmu-backup.timer
sudo journalctl -u jeongchongmu-backup.service --since today
```

S3와 보관 기간 설정은 root 전용 `/etc/jeongchongmu-backup.env`에 아래 형식으로 넣는다(권한 600). 자동 실패 알림 전송은 별도 운영 모니터링에 연결해야 한다. systemd에 실패가 기록되는 것을 외부 알림 완료로 보지 않는다.

```text
BACKUP_S3_URI=s3://본인-비공개-백업버킷/jeongchongmu
BACKUP_RETENTION_DAYS=7
```

## 복원

복원은 API를 중지하고 새 빈 DB/새 볼륨에서 수행한다. 실행 중인 API나 테이블이 있는 DB는 거부한다. **운영 볼륨을 삭제해 빈 DB를 만드는 방식은 사용하지 않는다.** 장애 복구용 새 서버에서 같은 배포 파일·프로젝트 이름을 준비해 DB만 먼저 기동하는 방식이 기본이다.

```sh
cd /opt/jeongchongmu
sudo docker compose --project-name jeongchongmu-prod --env-file .env.production -f deploy/compose.yml up -d db
sudo sh deploy/restore-db.sh /opt/jeongchongmu/.env.production /비공개경로/jeongchongmu-원본파일명.sql.gz
sudo docker compose --project-name jeongchongmu-prod --env-file .env.production -f deploy/compose.yml --profile public up -d --build
```

백업과 같은 이름의 `.sha256`도 같은 디렉터리에 있어야 한다. 신뢰할 수 있는 본인 백업만 사용한다. 체크섬·gzip 검사 뒤 SQL을 가져온다. 가져오다가 실패하면 DDL까지 모두 롤백되는 것은 아니므로 API를 시작하지 말고 새 빈 복원 대상으로 다시 확인한다.

복원 후 Flyway 이력과 앱 버전에 맞는지, 회원·가계부·공동 기록·정산 합계·권한이 맞는지 확인한 뒤 트래픽을 돌린다. Redis는 인증번호·요청 제한 등 휘발성 정보만 저장하므로 이 DB 백업에 포함하지 않는다. 복구 후 인증번호는 다시 요청하게 된다.

## 폐기용 검증 재실행

운영 서버가 아닌 개발 PC의 Docker에서 실행한다. `BACKUP_TEST_ROOT_PASSWORD`는 테스트용 임시 값만 사용한다.

```sh
export BACKUP_TEST_ROOT_PASSWORD=$(openssl rand -hex 24)
docker compose --project-name jc-backup-validation -f deploy/tests/compose.backup.yml up -d --build --wait
docker compose --project-name jc-backup-validation -f deploy/tests/compose.backup.yml exec -T db sh /validation/tests/backup-restore.sh
docker compose --project-name jc-backup-validation -f deploy/tests/compose.backup.yml down --volumes
unset BACKUP_TEST_ROOT_PASSWORD
```

검증 컨테이너에는 호스트 디렉터리·Docker 소켓·운영 자격증명·공개 포트를 연결하지 않는다. MySQL 8.4·mysqldump·gzip·파일 잠금·체크섬·보관 정리는 실제 실행한다. 컨테이너 내부의 Docker/S3/OCI 전송은 테스트 어댑터로 대체하므로 실제 Object Storage/S3 전달, IAM, 호스트 systemd와 공개 DNS/TLS는 별도 검증 대상이다.
