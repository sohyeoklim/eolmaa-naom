# 구현 구조 규칙

앞으로 프론트엔드와 백엔드는 기능(도메인)을 먼저 구분하고, 기능 안에서 역할별로 나눈다. 기존 기능을 수정하거나 새 기능을 추가할 때도 이 구조를 유지한다.

## 프론트엔드

- Git 저장소 루트에는 `frontend/`, `backend/`, 공통 `docs/`, `deploy/`를 둔다. Git 저장소는 루트 하나를 사용하며 애플리케이션별 `.git`을 만들지 않는다.
- 프론트 프로젝트 루트는 `frontend/`다. 이 절의 `src/`, `app/`, `assets/`, `tests/`, `scripts/`는 모두 `frontend/` 기준이다. Node/Expo/EAS 명령도 `frontend/`에서 실행한다.
- 애플리케이션 소스는 `frontend/src/`에 둔다. 저장소 루트에 화면·폼·도메인 계산·상태 관리 파일이나 프론트 package/config 파일을 새로 만들지 않는다.
- `src/features/<feature>/components`: 해당 기능의 UI·폼.
- `src/features/<feature>/hooks`: 기능 상태·컨텍스트·React 훅.
- `src/features/<feature>/api`: 해당 기능의 API 호출 및 기기 연동.
- `src/features/<feature>/types`: 해당 기능의 타입과 API 계약.
- `src/features/<feature>/utils`: 해당 기능의 순수 계산·검증·데이터 변환.
- `src/shared/{components,hooks,utils,api,theme}`: 여러 기능에서 함께 쓰는 범용 코드. `features`, `pages`, 앱 조립 코드를 참조하지 않는다. 지출·정산 전용 UI는 사용 화면이 여러 개여도 해당 기능 안에 둔다.
- `src/pages/<feature>`: 화면 구성, URL 매개변수와 기능 연결. feature 코드는 pages를 참조하지 않는다.
- `src/App.tsx`: 전역 provider·폰트·인증 보호·루트 내비게이션 조립.
- 이 프로젝트는 Expo Router를 사용한다. `frontend/package.json`의 `expo-router/entry`와 `frontend/app/`의 경로 파일을 유지한다. `app/`에는 화면 연결과 경로별 레이아웃만 두며, 웹 전용 `main.tsx`나 중복 앱 진입점을 추가하지 않는다.
- 사용하는 하위 폴더만 만든다. 빈 폴더나 기존 경로를 유지하기 위한 재수출 파일을 쌓지 않는다. 공통 UI의 작은 barrel과 Expo 경로 연결 파일은 허용한다.
- 파일을 옮기면 import/export/require, 타입 선언, 플랫폼 파일(`.native.js`), 테스트와 문서도 함께 수정한다. 기존 기능·API·URL은 구조 변경만을 위해 바꾸지 않는다.
- 테스트는 `frontend/tests/`에 두고 실제 `frontend/src/` 경로를 참조한다. `frontend/`에서 `npm test`, `npx tsc --noEmit`을 확인하고, 모듈 구조 변경 시 Expo의 웹·Android·iOS 번들을 확인한다. 브라우저 클릭 테스트는 사용자 요청이 있을 때만 수행한다.
- 앱의 `package.json`, `package-lock.json`, `app.json`, `eas.json`, `tsconfig.json`, 환경 파일·의존성·Expo 캐시는 `frontend/` 안에서 관리한다. 공용 문서·배포·백엔드를 참조할 때는 `__dirname` 기준 경로 등으로 프로젝트 경계를 명시한다.

## 백엔드

- 기준 패키지 `kr.jeongchongmu` 아래에 `auth`, `user`, `group`, `friend`, `expense`, `settlement`, `notification`, `legal`, `support`, `moderation`, `admin`처럼 기능별 패키지를 둔다.
- 각 기능 안에서 `controller`, `service`, `repository`, `dto`, `entity`를 필요에 따라 사용한다. 프론트의 components/hooks를 Java에 그대로 적용하지 않는다.
- 여러 기능에 공통인 설정·보안·예외·유틸리티는 `global/{config,security,exception,util}`에 둔다. 전역 controller/service 폴더에 기능을 모으지 않는다.
- controller는 HTTP 연결, service는 권한·업무 규칙·트랜잭션, repository는 저장소 접근, dto는 외부 전달 계약을 담당한다. DTO/repository가 service/controller에 의존하지 않도록 한다.
- 테스트 패키지도 기능과 계층을 따른다. 기존 `BackendArchitectureTest` 구조 검사를 유지한다.
- 이미 적용된 Flyway 파일은 수정하지 않고 새 버전의 마이그레이션을 추가한다. 구조 정리만을 위해 API 경로·DB 테이블·기존 기록을 바꾸지 않는다.

상세 구조와 검증 명령은 `docs/ARCHITECTURE.md`, 백엔드 계층별 설명은 `backend/README.md`를 참고한다.
