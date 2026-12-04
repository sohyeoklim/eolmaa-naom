# 정총무 백엔드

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
│   ├── entity/          User
│   └── dto/             프로필·탈퇴·계정 데이터 요청
├── group/
│   ├── controller/      모임 공유·초대·합류·총무 인계 API
│   ├── service/         모임 권한·원장 검증·참여 관리
│   ├── entity/          Event, EventMember, EventParticipant
│   └── dto/             초대·합류 링크·인계 요청
├── friend/
│   ├── controller/
│   ├── service/
│   ├── entity/          Friend, FriendGroup, FriendGroupMember
│   └── dto/
├── expense/
│   └── entity/          Expense, ExpenseItem, ExpenseShare
├── settlement/
│   ├── controller/
│   ├── service/         개인 정산 조회·송금 계산
│   ├── entity/          Transfer, SettlementSnapshot
│   └── dto/             SettlementTransfer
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
    ├── config/          CORS·개인정보/요청 제한 필터·응답 키 변환
    ├── controller/      상태 점검 API
    ├── exception/       공통 입력 오류·서비스 API 예외 처리
    ├── security/        세션 사용자·관리자 권한·감사 기록
    └── util/            공통 값·시각·이미지 검증
```

사용하는 계층에만 클래스를 둔다. 비어 있는 계층을 채우기 위한 클래스나 사용하지 않는 JPA repository는 만들지 않는다. 지출은 현재 모임의 계정 JSON 원장에 포함되므로 별도의 지출 API를 추가하지 않았다.

## 계층별 역할

- `controller`: HTTP 경로·입력 DTO·응답만 연결한다. 가입 및 계정 저장의 트랜잭션은 service에서 시작한다.
- `service`: 권한·동의·정산 규칙과 여러 저장 작업의 순서를 처리한다.
- `repository`: 분리된 인증/세션 SQL, 프로필 이미지, 계정 원장 버전·잠금, Redis 일회용 인증 정보를 관리한다. 다른 service/controller를 참조하지 않는다.
- `entity`: 기존 정규화 테이블의 JPA 매핑을 해당 도메인에 둔다. DB 테이블과 Flyway 이력은 변경하지 않는다.
- `dto`: 요청 데이터와 도메인 간 전달값을 담는다. controller/service 내부에 있던 외부 전달용 record를 독립 파일로 옮겼다.

`AccountDataRepository`는 모임 인계·탈퇴·신고 표시 제한에서도 같은 원장과 잠금을 사용하게 한다. `AccountDataService`는 검증·공유 관계 변경·계정 버전 저장을 하나의 트랜잭션으로 처리한다. `AuthRegistrationService`는 계정 생성과 동의·연령 확인 이력을 함께 커밋한다.

기존 `/api/auth`, `/api/account-data`, `/api/shared-groups`, `/api/member-friends`, `/api/notifications`, `/api/service`, `/public/*`, `/health/*` 경로 및 JSON 필드 이름을 유지한다. 기존 `LaunchApiController`는 도메인별 controller로 나눴고, `@ServiceApi`를 통해 해당 API의 camelCase 응답과 공통 오류 처리를 유지한다. CORS 설정은 `global/config/WebConfig.java` 한 곳에서 관리한다.

## 검증

```powershell
.\gradlew.bat clean test bootJar
```

`frontend/src/test/java`도 대상 도메인·계층에 맞춰 배치했다. `global/config/BackendArchitectureTest`는 패키지 경로 일치, controller의 DB 접근·트랜잭션 소유 금지, DTO와 repository의 역방향 의존 금지를 검사한다.

실제 DB/Redis 테스트는 전용 임시 인프라에 `JEONGCHONGMU_TEST_DB_URL`, `JEONGCHONGMU_TEST_DB_USERNAME`, `JEONGCHONGMU_TEST_DB_PASSWORD`, `JEONGCHONGMU_TEST_REDIS_HOST`, `JEONGCHONGMU_TEST_REDIS_PORT`를 설정해 실행한다. 미설정 시 해당 테스트는 생략된다. 일반 실행·배포 설정은 저장소 루트 README와 `deploy/README.md`를 참고한다.

검증 결과(2026-12-03): 기본 clean 테스트·bootJar 생성 성공. 격리된 MySQL 8.4·Redis에서 전체 테스트 **104개 통과, 생략/실패 0개**. Spring/JPA 기동, 가입·메일 인증·비밀번호 복구, 모임 공유·정산·탈퇴, API 응답 및 CORS, 계층 의존 규칙을 확인했다. 테스트용 컨테이너는 검증 후 정리했다.
