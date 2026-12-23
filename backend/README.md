# 얼마 나옴? 백엔드

Spring Boot 애플리케이션의 기준 패키지는 `kr.jeongchongmu`다. 기능을 도메인별로 나누고, 도메인 안에서 계층을 구분한다. 앞으로의 프론트·백엔드 구현도 루트 [AGENTS.md](../AGENTS.md)의 규칙과 [프로젝트 구조](../docs/ARCHITECTURE.md)를 따른다.

```text
src/main/java/kr/jeongchongmu/
├── ApiApplication.java
├── auth/
│   ├── controller/      가입·로그인·이메일 인증·비밀번호 복구 API
│   ├── service/         인증 규칙, 가입 트랜잭션, 메일 발송
│   ├── repository/      AuthRepository, RedisEmailChallengeStore
│   └── dto/             인증 요청·메일 이벤트·일회용 인증 정보
├── user/
│   ├── controller/      프로필·계정 데이터·회원 탈퇴 API
│   ├── service/         프로필·계정 데이터 저장·탈퇴 처리
│   ├── repository/      UserRepository, AccountDataRepository
│   └── dto/             프로필·탈퇴·계정 데이터 요청
├── group/
│   ├── controller/      모임 공유·초대·합류·총무 인계 API
│   ├── service/         모임 권한·원장 검증·참여 관리
│   ├── repository/      연결 해제 요청 저장
│   └── dto/             초대·합류 링크·인계 요청
├── friend/
│   ├── controller/
│   ├── service/         이메일 친구 요청·수락·재요청/횟수 제한
│   ├── repository/      친구 연결·이메일 조회·요청 시도 저장
│   └── dto/
├── settlement/
│   ├── controller/
│   ├── service/         개인 정산 조회·송금 계산
│   └── dto/             SettlementTransfer
├── ledger/
│   ├── controller/      비공개 개인 가계부 API
│   ├── service/         수입·지출 검증·소유권·버전 충돌 처리
│   ├── repository/      소유자별 개인 기록 JDBC 저장·조회
│   └── dto/             등록·수정·삭제 및 응답 계약
├── notification/
│   ├── controller/
│   ├── service/         모임 알림·설정·푸시·리마인더
│   └── dto/
├── legal/
│   ├── controller/      약관·동의 API와 공개 HTML
│   ├── service/
│   └── dto/
├── support/
│   ├── controller/
│   ├── service/         공지·FAQ·문의·답변
│   └── dto/
├── moderation/
│   ├── controller/
│   ├── service/         신고·차단·표시 제한
│   └── dto/
├── admin/
│   ├── config/          초기 관리자 등록
│   ├── controller/
│   ├── service/         운영 큐·문서·버전 정책·출시 점검
│   └── dto/
└── global/
    ├── config/          CORS·개인정보/요청 제한 필터·응답 키 변환·Java 마이그레이션
    ├── controller/      상태 점검 API
    ├── exception/       공통 입력 오류·서비스 API 예외 처리
    ├── security/        세션 사용자·관리자 권한·감사 기록
    └── util/            공통 값·시각·이미지 검증
```

사용하는 계층에만 클래스를 둔다. 저장소 접근은 JDBC, 스키마 변경은 Flyway를 사용한다. 실제 서비스에서 참조하지 않던 JPA 매핑과 의존성은 제거했다. 지출은 현재 모임의 계정 JSON 원장에 포함되므로 별도의 지출 API를 추가하지 않았다.

## 계층별 역할

- `controller`: HTTP 경로·입력 DTO·응답만 연결한다. 가입 및 계정 저장의 트랜잭션은 service에서 시작한다.
- `service`: 권한·동의·정산 규칙과 여러 저장 작업의 순서를 처리한다.
- `repository`: 분리된 인증/세션 SQL, 활성 회원 잠금, 계정 원장 버전·잠금, Redis 일회용 인증 정보를 관리한다. 다른 service/controller를 참조하지 않는다.
- `dto`: 요청 데이터와 도메인 간 전달값을 담는다. controller/service 내부에 있던 외부 전달용 record를 독립 파일로 옮겼다.

`AccountDataRepository`는 모임 인계·탈퇴·신고 표시 제한에서도 같은 원장과 잠금을 사용하게 한다. `AccountDataService`는 검증·공유 관계 변경·계정 버전 저장을 하나의 트랜잭션으로 처리한다. `AuthRegistrationService`는 계정 생성과 동의·연령 확인 이력을 함께 커밋한다.

기존 `/api/auth`, `/api/account-data`, `/api/shared-groups`, `/api/member-friends`, `/api/notifications`, `/api/service`, `/public/*`, `/health/*` 경로 및 JSON 필드 이름을 유지한다. 기존 `LaunchApiController`는 도메인별 controller로 나눴고, `@ServiceApi`를 통해 해당 API의 camelCase 응답과 공통 오류 처리를 유지한다. CORS 설정은 `global/config/WebConfig.java` 한 곳에서 관리한다.

## 검증

월별 소비 목표는 `ledger` 기능의 `/api/ledger/goals`와 Flyway V35 테이블을 사용한다. `LedgerGoalScheduler`가 한국 시간 기준 도달·말일 알림을 확인하고 기존 푸시 큐를 재사용한다. 월별 독립 저장·중복 알림 방지·집계 기준·배포 순서는 [월별 소비 목표](../docs/CONSUMPTION-GOALS.md)를 참고한다.

```powershell
.\gradlew.bat clean test bootJar
```

`backend/src/test/java`도 대상 도메인·계층에 맞춰 배치했다. `global/config/BackendArchitectureTest`는 패키지 경로 일치, controller의 DB 접근·트랜잭션 소유 금지, DTO와 repository의 역방향 의존 금지를 검사한다.

실제 DB/Redis 테스트는 전용 임시 인프라에 `JEONGCHONGMU_TEST_DB_URL`, `JEONGCHONGMU_TEST_DB_USERNAME`, `JEONGCHONGMU_TEST_DB_PASSWORD`, `JEONGCHONGMU_TEST_REDIS_HOST`, `JEONGCHONGMU_TEST_REDIS_PORT`를 설정해 실행한다. 미설정 시 해당 테스트는 생략된다. 일반 실행·배포 설정은 저장소 루트 README와 `deploy/README.md`를 참고한다.

V29는 초기 정규화·수동 백업용 테이블 14개 중 비어 있고 외래키 참조가 없는 테이블만 삭제했다. 이후 V31은 남아 있는 회원별 구형 `account_backup`·`account_backup_head`를 구형 수동 백업 데이터와 함께 삭제한다. 실제 앱 원장의 `account_data`·`account_data_head`는 유지하며 탈퇴에서 구형 백업을 참조하던 코드는 제거했다. 과거 마이그레이션은 수정하지 않았다. 대상과 검증 범위는 [폐기 기능 정리](../docs/LEGACY-CLEANUP.md)를 참고한다.

프로필 사진 수집 기능은 제거했다. V30은 전용 `user_profile_image` 테이블과 기존 사진을 삭제하고, 개인정보 처리방침의 새 게시 대기 후보를 추가한다. 회원 프로필의 이름·선택 정보와 문의 첨부·정산 기록은 유지한다. [프로필 이미지 제거](../docs/PROFILE-IMAGES.md)를 참고한다.

V37은 신고 완료 시각·관리자 요청 정보와 파기 실행 결과를 추가한다. `user/service/DataRetentionScheduler`가 시작 30초 후와 이후 매일 문의·완료 신고·탈퇴 보관본·관리자 기록의 만료 자료를 배치 삭제한다. V38은 운영자가 승인한 정식 약관·처리방침 `2026-12-08.1`을 게시하여 필수 동의 후 가입이 가능하게 한다. 전문 법률 검토 완료로 표시하지 않는다. [가입 문서 배포](../docs/legal/PUBLISHING.md), [보관·파기 운영](../docs/legal/RETENTION.md)을 참고한다.
