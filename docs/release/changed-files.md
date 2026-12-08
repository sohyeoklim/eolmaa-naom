# 이번 요청의 변경 파일

> 프로필 사진은 이후 제거했다. 아래 사진 등록·조회 검증은 이전 구현의 이력이며, 현재 동작과 V30은 [프로필 이미지 수집 제거](../PROFILE-IMAGES.md)를 참고한다.


이 작업 시작 전 작업 트리에 있던 모임 종료/새로고침/친구/이메일·Redis 관련 변경을 유지했다. 아래는 이번 마이페이지·출시 기능 구현에서 추가하거나 이어서 수정한 파일이다. 전체 `git diff`에는 이전 작업도 포함되므로 이를 이번 신규 작업으로 합산하지 않는다.

## 앱 및 공통 흐름

| 파일 | 변경 목적 |
| --- | --- |
| `frontend/src/pages/layouts/BottomTabs.js` | 계정→마이페이지, 프로필 탭 아이콘, 마이페이지에서 지출 추가 버튼 숨김 |
| `frontend/app/(tabs)/account.tsx` | 계정 데이터 로딩 실패와 독립적으로 마이페이지/삭제/고객지원에 접근 |
| `frontend/app/_layout.tsx` | 회원 상세·공개 법적 문서 라우트 및 앱 업데이트 안내 |
| `frontend/app/account/[section].tsx` | 마이페이지 상세 라우트 |
| `frontend/app/legal/[type].tsx` | 비로그인 문서 및 라이선스 라우트 |
| `frontend/src/features/user/components/AuthScreen.js`, `frontend/src/features/user/components/AuthScreen.d.ts` | 필수/선택 동의, 실제 서버 동의 요청, 프로필 편집 재사용 |
| `frontend/src/shared/api/client.js` | 안전한 서버 안내 문구 처리 범위를 신규 서비스/인증/계정 저장으로 확장 |
| `frontend/src/features/user/components/SignupConsent.js` | 시행 문서 조회, 전체/개별 동의·정책 미확정 표시 |
| `frontend/src/features/user/components/AppVersionNotice.js` | 실제 빌드 버전 기준 업데이트 안내 |
| `frontend/src/features/group/components/GroupMembers.tsx` | 공유 모임·모임원 신고 및 차단 진입 |
| `frontend/src/pages/user/AccountScreen.js` | 요청한 마이페이지 구성 및 실제 회원/버전/메뉴 |
| `frontend/src/pages/user/SecurityScreen.js` | 기존 계정 탭의 이메일 인증·비밀번호 재설정·회원 코드 기능 이동 |
| `frontend/src/pages/user/AccountPages.js` | 프로필 사진, 알림, FAQ/공지, 문의/첨부/답변, 동의, 모임/인계/과거 기록, 정산, 신고/차단, 삭제 접수, 버전 상세 |
| `frontend/src/pages/admin/AdminScreen.js` | 최소 관리자 화면 |
| `frontend/src/pages/legal/LegalPage.js` | 문서 버전/초안/본문·라이선스 조회 |
| `frontend/src/shared/components/service-ui.js` | 기존 토큰 기반 화면, 요청 상태·계정/화면 수명 확인, 재시도·메뉴·프로필 공통 요소 |
| `frontend/src/pages/notification/NotificationsScreen.js` | 공지 알림의 실제 공지 상세 이동 |
| `frontend/src/features/account/hooks/AccountProvider.js` | 약관 미동의 저장 거절 시 서버 안내 유지 |
| `frontend/app.json` | 1.0.0 및 플랫폼 빌드 번호/식별자, 사진 설명, 불필요 권한 제거 |
| `frontend/eas.json` | 내부 APK 및 스토어 AAB 빌드 프로필. 실제 서명/원격 빌드는 미실행 |
| `frontend/package.json`, `frontend/package-lock.json` | Expo 공식 이미지 선택기·앱 빌드 정보 및 라이선스 생성 명령 |

## 서버 (`backend/src/main/java/kr/jeongchongmu`)

| 파일 | 변경 목적 |
| --- | --- |
| 도메인별 `controller/*Controller.java` | 기존 LaunchApiController를 회원·모임·정산·알림·약관·지원·신고·운영 API로 분리 |
| `ServiceAccess.java` | 세션 기준 사용자/관리자 인가 및 감사 기록 |
| `ServiceJsonNames.java` | 신규 JSON의 camelCase 이름, 알림 ID는 유지 |
| `ApiInputErrors.java` | 비정상 입력을 민감값 반사 없이 처리 |
| `ApiRequestLimitFilter.java` | Redis 인증 요청 제한 및 요청 길이 검사 |
| `LegalService.java` | 시행 문서, 필수/선택 동의 검증·이력·철회·기존 회원 저장 동의·공개 별명 표현 검사 |
| `SupportService.java` | 내 프로필 사진, 공개 콘텐츠, 본인 문의/첨부/답변 |
| `SafeImage.java` | 이미지 형식·크기·해상도 검사, 재인코딩 |
| `NotificationSettings.java` | 회원별 6종류 설정 영속화 및 대기 푸시 취소 |
| `PersonalSettlementService.java` | 기존 계산기로 내 정산 목록·금액 반환 |
| `GroupMembershipService.java` | 명시적 총무 인계, 나가기, 본인 보관함 |
| `AccountLifecycleService.java` | 재인증·지정 총무 인계·무회원 모임 자동 종료/별도 보관·계정 및 모든 세션 삭제·전체 롤백 |
| `V24__account_settlement_archive.sql` | 탈퇴 시 완료/미완료 정산을 구분하여 별도 보관 |
| `AccountLifecycleServiceTest.java` | 금액·상태 보존, 다중 모임 인계 검증, 전체 롤백, 탈퇴 세션과 늦은 저장 차단 |
| `ModerationService.java` | 신고·차단·필터·신고 대상 문구 제한, 금융 기록 보존 |
| `ReleaseAdminService.java` | 운영 콘텐츠/법적 문서/설정/버전·감사·공지 알림 |
| `PublicServiceController.java` | 공개 약관/개인정보/계정 삭제 HTML |
| `AdminBootstrap.java` | 명시적 환경변수로 최초 운영자만 준비, 기본 비밀번호 없음 |
| `auth/AuthController.java` | 회원가입/프로필 동의와 필터 검증 및 안전한 오류 안내 |
| `auth/AuthService.java` | 현재 비밀번호 재확인. 기존 세션/로그아웃 구조 유지 |
| `AccountDataController.java` | 실제 약관 수락 후 저장, 표현 필터, 저장 오류 안내 |
| `GroupNotifications.java` | 각 알림 종류의 계정 설정 적용 |
| `MemberFriendService.java`, `SharedGroupService.java` | 차단 상호작용 검증 및 회원 잠금 |

## DB/리소스·테스트·문서

- `backend/src/main/resources/db/migration/mysql/V16__account_support_and_release.sql`
- `backend/src/main/resources/db/migration/mysql/V17__group_leave_history.sql`
- `backend/src/main/resources/db/migration/mysql/V18__release_drafts_and_faq.sql`
- `backend/src/main/resources/db/migration/mysql/V19__consent_change_history.sql`
- `backend/src/main/resources/db/migration/mysql/V20__moderation_context_and_queue_indexes.sql`
- `backend/src/main/resources/db/migration/mysql/V21__privacy_draft_abuse_controls.sql`
- `backend/src/main/resources/public-account-deletion.html`
- `backend/src/main/resources/application.yml`: 신뢰 프록시 처리 환경변수. 기존 DB/SMTP/Redis 설정 유지.
- `backend/src/test/java/kr/jeongchongmu/integration/LaunchReadinessMySqlTest.java`, `ApiRequestLimitFilterTest.java`: 신규 실제 DB/Redis·보안 검증.
- `backend/src/test/java/kr/jeongchongmu/group/service/SharedGroupAccessTest.java`, `MemberFriendAccessTest.java`, `RemovedBackupApiTest.java`: 신규 테이블 및 컨트롤러 의존성 반영.
- `backend/src/test/java/kr/jeongchongmu/auth/service/ReleaseConsentFixture.java`, `AuthIntegrationTest.java`, `AccountIsolationIntegrationTest.java`, `SharedGroupMySqlIntegrationTest.java`: 변경된 실제 가입 동의·저장 계약 및 Redis 요청 제한에 맞춘 테스트.
- `frontend/tests/public-account-deletion.test.js`: 실제 외부 삭제 HTML 스크립트의 로그인·상태·예외·중복 클릭 검증.
- `frontend/assets/fonts/OFL.txt`, `frontend/assets/licenses/upstream-notices.json`, `frontend/assets/open-source-licenses.json`: 실제 라이선스 고지와 원 저장소 출처.
- `frontend/scripts/generate-licenses.cjs`, `frontend/scripts/fetch-license-notices.cjs`: 설치 의존성 고지 생성 및 명시적 원 저장소 보완 도구.
- `docs/release/implementation-report.md`, `api.md`, `qa.md`, `changed-files.md`: 결과·명세·QA·파일 목록.
- `docs/release/server-test-results*.json`, `validation-results.json`, `permissions-check.json`, `license-review.json`, `npm-audit.json`: 실행 결과·확인 필요 항목의 증거.
- `README.md`: 마이페이지/출시 문서 및 관리자 준비/미확정 상태 안내 추가.

## 후속 보완

- `frontend/src/features/user/utils/minimum-age.js`, `frontend/tests/minimum-age.test.js`, `V22__minimum_age_fourteen.sql`: 만 14세 이상 가입 및 선택 생년월일 경계 검사. 법정대리인 흐름 제거.
- `HealthController.java`, `ReleaseReadiness.java`, `V23__operational_queue_indexes.sql`: 인프라/출시 준비 확인, 관리자 검색·페이지 조회 인덱스.
- `backend/Dockerfile`, `backend/.dockerignore`, `deploy/`: 비루트 실행 이미지, DB/Redis/API/TLS 구성, 환경변수 검사와 배포 안내·로컬 검증 스크립트.
- `frontend/scripts/native-license-inventory.cjs`, `frontend/scripts/check-mobile-release-config.cjs`, `frontend/tests/build-tooling.test.js`, `frontend/tests/deploy-config.test.js`, `frontend/tests/mobile-release-config.test.js`, `frontend/tests/release-licenses.test.js`: 실제 앱 의존성 고지·빌드 설정 및 보안 수정 검증.
- `frontend/src/pages/expense/ExpenseDetailsScreen.js`, `frontend/src/features/group/components/GroupMembers.tsx`, `frontend/src/pages/user/AccountPages.js`, `ModerationService.java`: 지출 신고 진입, 게스트 차단 표시와 정산 금액을 보존하는 내용 제한.
- `docs/release/followup-report.md`, `server-test-results-final.json`, `deployment-smoke-results.json`, `deployment-fault-check.json`, `validation-results.json`: 후속 작업과 실제 최종 실행 결과.

`dist/release-verified`, `dist/*test*.log`, `backend/build`는 검증 산출물이며 기존 ignore 규칙에 따라 버전 관리 대상이 아니다. 서명된 네이티브 앱이나 배포된 서버 산출물로 간주하지 않는다.
