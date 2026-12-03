# 출시 기능 테스트 및 수동 QA

> 회원 탈퇴는 이후 사용자 결정에 따라 실제 삭제·지정 총무 인계·자동 보관으로 변경했다. 아래 접수 전용 탈퇴 결과는 이전 구현의 실행 이력이다. 현재 동작과 최신 검증 결과는 [회원 탈퇴 안내](../ACCOUNT-DELETION.md)를 참고한다.

기준일: 2026-12-03. PASS는 실제 실행한 결과만 표시한다. BLOCKED는 정책 결정 전 구현 범위 밖, NOT RUN은 환경/실기기 미확보로 미실행이다. 가입 연령은 사용자 결정으로 만 14세 이상이다. 테스트의 약관 공개는 법적 효력이 없는 **테스트 fixture**이며 법률 검토 완료가 아니다.

## 실행 환경 및 결과

- 전용 `mysql:8.4`와 `redis:8-alpine` 컨테이너. 임의 포트의 loopback 연결. 사용자 운영 DB를 사용하지 않았다.
- Java 21/Gradle 9.8.2. Flyway V1~V23 및 JPA validate 기동. H2 테스트도 영향 경로에 한해 실행.
- 최종 서버 결과는 `server-test-results-final.json` 및 `validation-results.json` 참조. 현재 만 14세 정책과 보호자 기능 부재, 관리자 검색/페이지, 지출 문구 제한을 실제 DB와 비교한다.
- 중간 실행에서 차단 요청의 누락 boolean 처리 1건이 실패했으며 nullable 필드로 수정 후 통과했다. 이 실패를 최초 실행 성공으로 기록하지 않는다.
- 이전에 검증한 순수 Node 정산/환율/저장소 전체는 반복하지 않았다. 가입·저장 계약이 변경된 기존 통합 테스트는 수정한 fixture로 회귀 검증했다.
- TypeScript 검사, Expo iOS/Android/웹 번들 생성, 권한 config introspection 실행. 네이티브 서명 빌드·기기 실행·브라우저 UI 자동 조작은 미실행.
- 외부 삭제 페이지 실제 JS를 읽어 실행한 VM/DOM/fetch 시뮬레이션 3개 통과. 실제 브라우저·공개 서버 E2E와 구분한다. 서버 `bootJar` 패키징도 통과.

## API·DB 자동 검증 케이스

| TC ID | 대상 | 사전 조건 | 절차 | 입력 | 기대 결과 | 실제 결과 | 결과 | 우선순위 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TC-001 | 마이페이지 내 프로필 | 회원 A/B 세션 | A 프로필 요청·DB 확인 | A 토큰 | 본인 이메일/별명만 반환 | 본인 조회 및 타인 값 미변경 | PASS | P1 |
| TC-002 | 프로필 수정/IDOR | A/B 존재 | A 수정 요청에 B ID를 추가 후 두 행 비교 | nickname+userId:B | A만 수정 | A 값 저장, B 유지 | PASS | P0 |
| TC-003 | 프로필 이미지 | A/B 세션 | PNG 등록, SVG 등록, 삭제 및 blob 확인 | 2×2 PNG / SVG base64 | 내 PNG 저장, SVG 거절, 삭제 반영 | PNG 저장·B 행 없음·SVG400·삭제0행 | PASS | P0 |
| TC-004 | 비인증 접근 | 토큰 없음 | profile/deletion 요청 | 인증 헤더 없음 | 401 | 401 | PASS | P0 |
| TC-005 | 필수 약관 | 테스트 시행 문서 | 동의 없는 가입 후 계정 수 확인 | consents:[] | 400·미생성 | 400·local_account0행 | PASS | P0 |
| TC-006 | 선택 미동의 가입 | 테스트 시행 필수/선택 문서 | 선택 정보 없이 필수만 수락 | 필수2개 동의 | 정상 가입·선택 동의 없음 | 200·동의2행·선택값NULL | PASS | P0 |
| TC-007 | 연령 확인 조건부 | 테스트 설정 minimumAge14 | 확인 false/true로 가입 | ageConfirmed | false거절, true기록 | 400/200·확인14저장 | PASS | P0 |
| TC-008 | 미확정 약관 | 공개 terms/privacy 없음 | 신규 가입·공개 페이지 조회 | 가입 본문 | 신규가입 보류·초안 구분 | 503·registrationReady false·초안 표시 | PASS | P0 |
| TC-009 | 기존 회원 동의 | 내부 테스트로 기존 계정 생성 | 동의 행 수·저장/동의/철회 후 저장 확인 | 기존 토큰 | 임의 이력 없음·미동의 작성 제한 | 동의0행·403→동의 후200→철회403·조회/삭제 안내 가능 | PASS | P0 |
| TC-010 | 동의 이력/철회 | A 및 선택 문서 | 선택 수락→프로필 저장→철회 | 생년월일/성별 | 수락/철회 및 값 삭제 | 변경 이벤트2행·두 필드NULL | PASS | P0 |
| TC-011 | 알림 설정 영속성 | A 세션 | 6종류 끄고 새 세션으로 조회 | all false | 재로그인 후 유지 | DB0값·새 세션false·종류별 생성 조건false | PASS | P1 |
| TC-012 | 공개 공지/FAQ | 관리자·일반 회원 | 비공개→공개, FAQ 검색 | notice/faq | 비공개404·공개200 | 일치·FAQ 결과 존재 | PASS | P1 |
| TC-013 | 공지 알림 중복 | 공개 가능한 공지 | 같은 공지를 반복 공개 저장 | 같은 article ID | 회원당 해당 알림1건 | account_notification1행 | PASS | P1 |
| TC-014 | 문의 중복/소유권 | A/B, 관리자 | 같은 키 접수2회·B 상세 조회 | 동일 requestId | 1건 및 타인404 | 같은ID·1행·404 | PASS | P0 |
| TC-015 | 문의 답변/상태 | 실제 A 문의 | 관리자 answered 답변·A 조회 | 실제 답변 | DB 저장·본인 답변 조회 | reply1행·상태answered·본문일치·audit존재 | PASS | P1 |
| TC-016 | 관리자 인가 | 일반 A | 관리자 목록 호출 | A 토큰 | 403 | 403 | PASS | P0 |
| TC-017 | 첨부 악용/롤백 | A | 잘못된 문의 이미지로 접수 후 행 확인 | SVG·정상 본문 | 400·본문도 미저장 | 해당 키 문의0행 | PASS | P0 |
| TC-018 | 진단 민감값 | A | 진단 칸에 토큰/임의문자열 제출 | appVersion=토큰 | 진단 데이터로 저장 안 함 | appVersion/osName NULL | PASS | P0 |
| TC-019 | 신고 접근/중복 | 공유 모임 A/B, 외부 C | C 신고·B 동일키 신고2회 | group/member/reason | C404·B1건 | 일치 | PASS | P0 |
| TC-020 | 차단/공동 금액 | A/B 공유 원장 | B가 A 차단 후 새 친구 요청 및 원장 비교 | owner member ID | 새 상호작용403·기존 조회/금액 유지 | 403·원본JSON불변·각45,000원 | PASS | P0 |
| TC-021 | 운영자 표시 제한 | 신고 존재·관리자 | 신고 이름 제한 후 거래와 정산 비교 | report ID | 이름만 제한·금액 유지 | 이름 변경·expenses동일·45,000원 유지 | PASS | P0 |
| TC-022 | 총무 이전 | 실제 A/B 공유 모임 | B의 무권한 이전·A의 B 지정 이전 | memberId:b | 권한 검증·금융 기록 유지 | 403/200·owner변경·people/expenses/payments동일 | PASS | P0 |
| TC-023 | 모임 나가기/보관함 | 이전 총무가 일반 모임원 | 나가기2회·기존 접근·보관함 확인 | 동일 group ID | 사본1건·현재 접근 해제 | 200/200·현재404·사본1행·거래동일 | PASS | P1 |
| TC-024 | 미완료 총무 삭제 요청 | A 총무·미완료45,000원 공유 | 오인증/미확인 요청 후 동일 계정 동시2요청 | 현재 비밀번호+확인 | 오인증400·요청1건·계정/금액 유지 | 400/400·동시200·1행·상태received·계정미삭제 | PASS | P0 |
| TC-025 | 삭제 요청 관리자 안내 | 접수 건 및 관리자 | 처리 안내 저장 후 DB 조회 | 안내 body | processing·안내·audit | 일치 | PASS | P0 |
| TC-026 | 외부 웹 삭제 경로 | 서버 기동 | 비인증 HTML 조회 및 보호 API 확인 | /public/delete-account | 이름/본인확인/보존안내·안전 헤더 | HTML200·CSP/frame금지·영구저장미사용·API401 | PASS(HTTP) | P0 |
| TC-027 | 만료/폐기 세션 | A/B | A 로그아웃·B 만료 시각 변경 후 보호 API | 기존 토큰 | 401 | 401 | PASS | P0 |
| TC-028 | 요청 제한/Redis 장애 | Redis 모의 반환 | 31번째 결과/장애로 필터 실행 | 로그인 요청 | 429 또는503·정보미노출 | 일치·Retry-After900·비밀값미반사 | PASS | P0 |
| TC-029 | 버전 URL/약관 공개 검증 | 관리자 | 가짜 URL/정책 미확정 게시 시도 | 임의도메인/미확정운영 | 400/409·가짜링크없음 | 일치·선택업데이트상태확인 | PASS | P1 |
| TC-030 | 기존 생성·참여·정산 회귀 | 독립 DB의 실제/모의 세션 | 기존 공유·멤버·저장·입금·정산 시나리오 | 기존 fixture+새 동의계약 | 종전 인가/정합성 유지 | 영향 테스트20+MySQL5통과 | PASS | P0 |
| TC-031 | 공개 별명 표현 필터 | 운영자 필터 및 A | 금지 표현으로 프로필 변경 후 행 확인 | 설정된 테스트 금지 표현 | 400·기존 별명 유지 | 400·DB 기존값 동일 | PASS | P0 |
| TC-032 | 외부 삭제 스크립트 예외/중복 | VM DOM/fetch fixture | 로그인·처리 안내·미확인/동시 클릭·연결 실패 | 실제 HTML 스크립트+camelCase 응답 | 안내 일치·1회 요청·버튼 복구 | 신규 Node 3개 통과 | PASS(시뮬레이션) | P0 |

| TC-033 | 14세 경계·기능 제거 | 시행 테스트 문서 | 확인 누락/생일 전날·생일·보호자 경로 확인 | 연령 자가확인·선택 생년월일 | 서버 거절/허용 일치·보호자 API 없음 | 상세 최종 자동 결과 참조 | PASS | P0 |
| TC-034 | 관리자 과거 목록 | 200건 초과·동일 시각 기록 | 검색·상태 필터·끝 페이지까지 조회 | 커서 페이지 | 누락/중복 없음·일반 회원403 | 상세 최종 자동 결과 참조 | PASS | P2 |
| TC-035 | 로컬 배포 이미지 | 전용 폐기용 DB·계정 | 로그인·PNG 저장/삭제·정책·로그아웃·Redis 중단/복구 | 실제 HTTP | 정상 동작·장애503·복구200 | deployment-smoke-results/fault-check 참조 | PASS(로컬) | P0 |

## 실기기·운영 QA 및 보류 케이스

| TC ID | 대상 | 사전 조건 | 절차 | 입력 | 기대 결과 | 실제 결과 | 결과 | 우선순위 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TC-M01 | 모바일 마이페이지 동선 | 실제 iOS/Android 빌드 | 각 메뉴→상세→뒤로, 키보드/스크롤/작은 화면 | 1.0.0 | 실제 본인 정보·모든 메뉴 동작·가림 없음 | 타입/번들만 확인, 기기 미실행 | NOT RUN | P1 |
| TC-M02 | 사진 거부/제한/변경 | 실제 사진 권한 환경 | 선택기 취소·제한사진·거부·큰사진·삭제 | JPG/PNG 및 권한 거부 | 핵심기능 유지·명확한 오류·충돌 없음 | config의 불필요 권한 제거 확인만 수행 | NOT RUN | P0 |
| TC-M03 | OS 알림 거부 | 실제 앱·푸시 설정 | 거부→설정 재방문→허용/철회 | 알림 권한 | 정산 유지·서버 설정과 권한 구분 | 서버 설정 영속성만 검증 | NOT RUN | P0 |
| TC-M04 | SMTP 실수신 | 실제 SMTP/발신계정 | 계정 인증·비밀번호 재설정 메일 수신/사용 | 본인 이메일 | 1회 사용·메일 도달·재설정 후 세션 폐기 | SMTP 미정·미발송 | NOT RUN | P0 |
| TC-M05 | 푸시 실수신 | EAS/APNs/FCM 및 기기 | 종류별 알림 켜기/끄기·로그아웃·공지 | 기기 토큰 | 허용만 수신·로그아웃 기기 미수신 | 앱 알림/큐 코드 및 설정만 검증 | NOT RUN | P1 |
| TC-M06 | 네트워크·서버 오류 UI | 실제 기기+서버 장애 제어 | 로딩 중 뒤로/재요청·오프라인·503·401 | 문의/프로필/목록 | 무한로딩·다른 계정 응답 유출 없음 | API 오류/보호와 번들만 검증, UI 미실행 | NOT RUN | P1 |
| TC-M07 | 실제 외부 URL 삭제 흐름 | 공개 HTTPS 도메인 | 앱 없는 기기 브라우저에서 로그인/접수/재방문 | 본인 계정 | 안내·재인증·상태 확인 | localhost HTTP만 확인, 공개 배포 없음 | NOT RUN | P0 |
| TC-M08 | 실제 탈퇴 완료/토큰 | 확정 탈퇴·보존 정책/삭제 엔진 | 개인/총무/채권·채무/완료기록/중복·동시 탈퇴 및 토큰 재사용 | 실제 삭제 요청 | 개인 정보 파기·공동 금액 정합·모든 세션 거절 | 사용자 결정으로 접수/안내까지 구현 | BLOCKED | P0 |
| TC-M09 | 다수 모임·구형 기록/백업 | 확정 파기·인계 정책 | 여러 총무/참여 관계 및 과거 버전·정규화 테이블·백업 검증 | 혼합 이전데이터 | 손상·잔존 개인정보 범위 검증 | 정책 미정·삭제 엔진 없음 | BLOCKED | P0 |
| TC-M10 | 소셜 신규 동의/Apple 폐기 | 소셜 로그인 도입 | 신규 계정 동의·삭제 시 외부 토큰 폐기 | 외부 공급자 | 정책 검토 및 필요한 동등 로그인 | 현재 소셜 로그인 기능 없음 | 해당 없음 | P0(도입 시) |
| TC-M11 | 릴리스 권한/라이선스/보안 | 실제 IPA/AAB 빌드 | 병합 Manifest/PrivacyManifest/Pods·AAR고지/취약점 확인 | 최종 산출물 | 불필요 권한 없음·고지/정책 일치 | config/JS패키지만 확인, 앱 고지 누락0·npm audit0, 최종 네이티브 배포물 확인 필요 | NOT RUN | P0 |
| TC-M12 | 스토어 제출 | 정책·도메인·삭제·기기 QA 완료 | 콘솔 개인정보/삭제/지원/연령/등급/심사계정 설정 후 제출 | 실제 계정/서명 | 운영 상태와 신고 일치 | 개발자 계정 연동·제출 없음 | NOT RUN | P0 |

## 재실행 방법

전용 빈 테스트 DB와 Redis를 준비한다. 운영 DB 사용 금지. 실행 결과는 매번 해당 실행의 XML/HTML 보고서로 판단한다. MySQL 테스트가 여러 번 실행될 때 Redis 인증 제한 카운터를 공유할 수 있으므로 별도 테스트용 Redis DB/인스턴스를 사용한다.

```powershell
# 환경변수 값은 본인이 만든 일회성 테스트 서버만 지정
$env:JEONGCHONGMU_TEST_DB_URL='jdbc:mysql://127.0.0.1:<test-port>/<test-db>?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC'
$env:JEONGCHONGMU_TEST_DB_USERNAME='<test-user>'
$env:JEONGCHONGMU_TEST_DB_PASSWORD='<test-password>'
$env:JEONGCHONGMU_TEST_REDIS_PORT='<test-redis-port>'
$env:JEONGCHONGMU_TEST_REDIS_DATABASE='0'
cd backend
./gradlew.bat test --tests kr.jeongchongmu.integration.LaunchReadinessMySqlTest --tests kr.jeongchongmu.global.config.ApiRequestLimitFilterTest --tests kr.jeongchongmu.group.service.SharedGroupAccessTest --tests kr.jeongchongmu.friend.service.MemberFriendAccessTest --tests kr.jeongchongmu.global.controller.RemovedBackupApiTest --tests kr.jeongchongmu.auth.service.AuthIntegrationTest --tests kr.jeongchongmu.auth.service.AccountIsolationIntegrationTest --tests kr.jeongchongmu.auth.service.SharedGroupMySqlIntegrationTest
```

현재 환경에서는 Gradle 배포 경로를 직접 사용해 실행했다. 실제 결과 원본은 `backend/build/test-results/test`와 `backend/build/reports/tests/test`에 있으며, 저장한 요약은 이 디렉터리의 `server-test-results*.json`에 있다. 테스트 컨테이너는 검증 후 정지한다.
