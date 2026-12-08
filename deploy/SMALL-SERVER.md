# 2GB 초기 소규모 서버 구성

사용자 서버 예산은 월 1만~2만원이다. EC2 `c7i-flex.large`의 사용자 화면상 Linux 기본 요금은 시간당 $0.11072(730시간 약 $80.83)여서 장기 운영 예산에 맞지 않는다. AWS 내 비용 절감 후보는 **Lightsail Linux/Unix 일반형 2GB, IPv4 포함 월 $12**다. 저장 공간 60GB와 정해진 전송량을 포함하며 세금·환율·스냅샷/외부 백업·초과 전송 등은 별도다. 원화 총액이 예산 안에 드는지 실제 계정에서 확인한다. 4GB 일반형은 월 $24다. [공식 번들](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-bundles.html)

신규 Lightsail 고객의 과거 3개월 무료 체험은 현재 AWS 크레딧 방식으로 대체됐다. 무료 기간과 크레딧 적용은 실제 계정에서 확인하고 상시 무료로 취급하지 않는다. 실제 Lightsail/EC2는 아직 생성하지 않았다. [과금·혜택 안내](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-frequently-asked-questions-faq-billing-and-account-management.html)

## 선택적 배포 설정

기본 `compose.yml`은 기존 4GB 권장 구성을 유지한다. 2GB 초기 운영을 검토할 때만 아래처럼 `compose.small.yml`을 함께 사용한다. 같은 서버에서 이 파일 없이 `up`하면 기본 자원 설정으로 돌아가므로 모든 기동·업데이트 때 함께 지정한다.

```sh
cd /opt/jeongchongmu
sudo docker compose --project-name jeongchongmu-prod --env-file .env.production -f deploy/compose.yml -f deploy/compose.small.yml --profile public up -d --build
sudo docker compose --project-name jeongchongmu-prod --env-file .env.production -f deploy/compose.yml -f deploy/compose.small.yml --profile public ps
```

| 컨테이너 | 메모리 제한 | 조정 사항 |
| --- | --- | --- |
| API | 640MiB | Java 힙 최대 약 384MiB, Hikari 최대 5/최소 1, Tomcat 최대 32/최소 2 스레드 |
| MySQL | 640MiB | InnoDB 버퍼 128MiB, 최대 연결 30, 내부 메모리 임시 테이블 합계 32MiB, 테이블 캐시 축소 |
| Redis | 128MiB | 데이터 상한 32MiB, 기존 noeviction 유지 |
| Caddy | 128MiB | HTTPS와 인증서 처리를 위한 여유 |
| 합계 | **1536MiB** | 2GiB VM 기준 나머지 약 512MiB는 OS·Docker 등의 공간 |

메모리 제한은 항상 사용하는 양이나 예약량이 아니다. 각 컨테이너의 추가 스왑 사용은 제한과 같게 설정해 메모리 부족을 스왑으로 숨기지 않는다. OS·Docker·다른 프로세스는 위 제한 밖에서 메모리를 사용하므로 실제 VM 전체 사용량도 확인해야 한다.

MySQL Performance Schema는 이 선택 설정에서 꺼진다. SQL 실행 통계의 세부 관측 기능이 줄어들며 작은 캐시·풀은 동시 요청이 많을 때 대기와 디스크 I/O를 늘릴 수 있다. 데이터·트랜잭션·권한·Redis 장애 차단·DB 포트 비공개·로그 회전은 유지한다. DB 스키마와 앱 소스는 이 변경으로 수정하지 않는다. 빌드는 PC/CI에서 수행한다.

## 서버와 도메인

API와 공개 안내 페이지는 기존 `https://api.jeongchongmu.app`을 사용한다. Ubuntu·Docker·앱 빌드·약관 게시·SMTP/푸시 검증 순서는 [모바일 배포 안내](AWS-MOBILE.md)의 공통 절차를 따른다. Lightsail을 선택하면 EC2 보안 그룹 대신 Lightsail 방화벽에서 SSH는 관리자 IP, TCP 80/443은 서비스용으로 허용한다. DB·Redis·8080은 공개하지 않는다. Cloudflare에는 실제 서버의 IPv4로 `api` A 레코드를 연결한다.

백업/복원 스크립트의 `compose exec`는 같은 프로젝트·서비스 이름으로 이미 실행 중인 컨테이너를 사용하므로 그대로 사용할 수 있다. 새 복구 서버의 DB/API를 기동할 때는 위의 두 Compose 파일을 사용한다. 외부 백업의 EC2 IAM 역할 설정은 EC2용이며 Lightsail에 그대로 적용되지 않는다. Lightsail을 선택하면 외부 저장 인증·보관·복원 절차를 해당 환경에서 별도로 준비한다. 현재 외부 S3 전달과 실제 2GB VM은 미검증이다.

## 검증 범위

테스트는 `jc-small-validation`이라는 별도 Docker 프로젝트와 폐기용 계정/볼륨을 사용한다. 다음 파일은 로컬에서만 사용하는 테스트 설정이며 운영에 합치지 않는다.

```text
deploy/tests/compose.small-smoke.yml
deploy/tests/Caddyfile.small-smoke
deploy/tests/small-server.ps1
```

테스트 설정은 API와 Caddy의 임시 포트를 `127.0.0.1`에만 연결하고 프록시는 인증서 발급 없는 HTTP를 쓴다. 실제 프로덕션 Caddy 설정은 그대로 유지한다. 4개 서비스 기동, DB/Redis readiness, 동시 4개 인증 조회 100회, 기존 smoke 13항목, 런타임 MySQL 설정과 메모리/OOM/재시작 상태를 확인한다.

이 결과는 **메모리 제한 컨테이너에서의 기본 동작 검증**이다. 실제 Lightsail의 CPU 성능, OS 전체 메모리·장시간 부하·다량 지출/모임 데이터·SMTP/푸시·다수 SSE·인증서 발급을 검증한 결과가 아니며 사용자 수나 안정성을 보장하지 않는다. 실제 서버에서 소규모 테스트를 시작하고 OOM·응답 지연·DB 풀 대기·Redis 메모리·디스크를 확인하며 확장 여부를 결정한다.
