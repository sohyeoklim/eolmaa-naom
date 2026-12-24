# 기능별 프로젝트 구조

프론트엔드와 백엔드는 기능을 먼저 나누고 기능 안에서 역할을 구분한다. 지속적으로 적용할 작업 규칙은 루트 [AGENTS.md](../AGENTS.md)에 둔다.

```text
정총무/
├── .git/              하나의 Git 저장소
├── frontend/          Expo·웹 앱과 독립 package/config
├── backend/           Spring Boot 앱
├── deploy/            공통 배포 설정
├── docs/              공통 문서·출시 근거 자료
├── AGENTS.md
└── README.md
```

루트에는 프론트 `src/`, `app/`, `package.json`을 두지 않는다. 루트 `dist/`는 기존 공통 개발·배포 검증 자료이고, 새 프론트 번들은 `frontend/dist/`에 생성한다. 기존 프론트 미리보기·검증 산출물은 `frontend/output/`에 보존한다.

## 프론트엔드

다음 트리는 `frontend/` 기준이다. Node·Expo·EAS 명령은 이 디렉터리에서 실행한다.

```text
app/                         Expo Router 경로 연결·경로별 레이아웃
src/
├── App.tsx                  전역 provider·폰트·루트 Stack
├── features/
│   ├── user/
│   │   ├── components/      가입·로그인·이메일 인증·비밀번호 복구
│   │   ├── hooks/           AuthProvider, useService
│   │   ├── api/             가입·로그인·현재 회원·로그아웃 API
│   │   ├── types/           User, Session, AuthState
│   │   └── utils/           가입 검증·세션 저장·복원
│   ├── account/             계정 원장 상태·저장·화면 준비 처리
│   ├── admin/               관리자 게시·문의·신고·설정 UI와 입력 검증
│   ├── group/               모임 폼·멤버·초대·공유 규칙·과거 차수 호환
│   ├── friend/              친구 목록·요청·회원 친구 연결
│   ├── expense/             지출 폼·항목·분배 비율·여행 경비·사용자 카테고리
│   ├── settlement/          정산 UI·송금 기록·잔액 계산
│   ├── spending/            모임 소비 통계 계산·표시
│   ├── ledger/              비공개 개인 수입·지출·월별 통계
│   └── notification/        알림 전용 상태·폴링 및 웹/네이티브 기기 알림 어댑터
├── shared/
│   ├── components/          공통 입력·달력·피드백·기본 UI
│   ├── hooks/               목록 새로고침
│   ├── utils/               날짜·금액 입력·API 주소 검증
│   ├── api/                 HTTP 전송·응답 오류 처리
│   └── theme/               디자인 토큰·기존 색상 매핑
└── pages/                   기능별 화면 구성 및 공통 탭 레이아웃
tests/                       단위 테스트·프론트 구조 검사
```

기능 안에는 사용하는 역할 폴더만 둔다. 공통 코드는 `shared`에, 도메인 규칙은 `features`에 둔다. `pages`는 여러 기능을 조립할 수 있고, `features`는 `shared`를 사용할 수 있다. 반대 방향의 의존은 허용하지 않는다. 기능 간 재사용은 구체적인 모듈을 참조하고 순환 의존을 추가하지 않는다.

`AuthProvider`는 가입 화면에서 분리했으며, 인증 타입은 `user/types/auth.ts`, API 호출은 `user/api/auth.js`에 있다. 기존 `ui.js`의 범용 입력·스타일은 `shared/components/form-ui.js`, 지출 편집은 `expense/components/expense-ui.js`, 사람별 정산 상세는 `settlement/components/PersonBreakdown.js`로 구분했다. 기기 알림의 `.native.js`와 기본 파일은 같은 기능의 `api` 폴더에 함께 둔다.

`NotificationProvider`는 알림 목록·읽지 않은 개수·기기 푸시 상태와 활성 상태의 60초 폴링을 담당한다. 알림을 표시하는 화면은 `useNotifications`를, 모임 작업 뒤 알림만 갱신하는 `AccountProvider`는 상태와 분리된 `useNotificationActions`를 사용한다. 두 Provider는 로그인 토큰 변경 시 함께 다시 생성한다. `AccountProvider`의 모임 조회용 데이터는 원본 계정·공유 데이터가 같으면 같은 참조를 유지하여 알림 갱신이나 저장 상태 변경만으로 가계부를 재집계하지 않는다.

Expo Router가 `frontend/package.json`의 `expo-router/entry`에서 앱의 `app/_layout.tsx`를 읽고 `src/App.tsx`를 연결한다. `main.tsx`를 별도로 만들지 않는다. 소스·assets·테스트·앱 설정·스크립트·로컬 환경과 의존성은 `frontend/` 안에 함께 둔다. 공용 문서와 배포 및 백엔드는 형제 폴더에 둔다. 앱 내부의 상대 경로·기존 화면 URL·API 계약은 유지한다.

`frontend/app.config.js`는 Expo 빌드 설정 파일로 `app.json`을 바탕으로 Android Firebase 클라이언트 설정 경로를 연결한다. EAS의 `GOOGLE_SERVICES_JSON` 파일 환경변수 또는 Git에서 제외한 로컬 `frontend/google-services.json`을 사용한다. 앱 화면·도메인 코드는 이 파일에 넣지 않는다.

## 백엔드

```text
backend/src/main/java/kr/jeongchongmu/
├── ApiApplication.java
├── auth/{controller,service,repository,dto}
├── user/{controller,service,repository,dto}
├── group/{controller,service,repository,dto}
├── friend/{controller,service,repository,dto}
├── settlement/{controller,service,dto}
├── ledger/{controller,service,repository,dto}
├── expense/{controller,service,repository,dto}
├── notification/{controller,service,dto}
├── legal/{controller,service,dto}
├── support/{controller,service,dto}
├── moderation/{controller,service,dto}
├── admin/{config,controller,service,dto}
└── global/{config,controller,exception,security,util}
```

백엔드는 이미 기능별 패키지를 사용하므로 이 구조를 유지한다. HTTP·업무 규칙·저장소·전달 타입을 각 도메인 안에 둔다. 자세한 책임은 [백엔드 README](../backend/README.md)를 참고한다.

현재 저장 경로는 JDBC와 계정별 JSON 원장이다. 사용하지 않는 초기 JPA 모델·의존성은 제거했다. SQL 마이그레이션은 `resources/db/migration/mysql`, 조건부 테이블 정리를 위한 Java 마이그레이션은 `global/config/migration`에 둔다. 두 경로 모두 Flyway에서 검색하며 기존 이력은 유지한다. [폐기 기능·테이블 정리](LEGACY-CLEANUP.md)를 참고한다.

## 검증

개인 가계부는 모임·계정 JSON 원장과 분리한 JDBC 테이블 및 `/api/ledger/entries`를 사용한다. 1차 구현 범위·API·V32·개인정보 처리·검증 결과는 [개인 가계부](PERSONAL-LEDGER.md)를 참고한다.

```sh
cd frontend
npm test
npx tsc --noEmit
npx expo export --platform all --output-dir dist/architecture-check
```

```powershell
cd backend
.\gradlew.bat test --console=plain
```

프론트 구조 검사는 공통 코드의 기능 의존, feature의 page 의존, 잘못된 상대 경로, 루트·옛 폴더로의 소스 재추가를 확인한다. 백엔드 구조 검사는 기존 `BackendArchitectureTest`에서 패키지·계층별 의존을 확인한다.
