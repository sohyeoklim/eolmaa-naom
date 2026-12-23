# 얼마 나옴? 프론트엔드

Expo 앱과 웹의 프로젝트 루트는 이 `frontend/` 폴더입니다. Git 저장소는 상위 `정총무/` 하나를 사용합니다.

저장소 루트에서 처음 실행할 때:

```sh
cd frontend
npm ci
npm start
```

이미 의존성이 설치되어 있으면 `frontend/`에서 `npm start`만 실행합니다. 웹은 `npm run web`입니다. 로컬 API 주소는 이 폴더의 `.env.local`에 `EXPO_PUBLIC_API_URL`로 설정합니다. 환경 파일은 Git에서 제외합니다.

Expo Go에서 Wi-Fi가 바뀌면 PC의 IPv4 주소도 다시 확인합니다. `.env.local`의 API 주소가 이전 네트워크 주소를 가리키면 요청이 백엔드까지 도달하지 않아 서버 로그가 없을 수 있습니다. 현재 PC 주소로 수정한 뒤 Expo가 이전 주소를 계속 번들링하는 경우 개발 서버를 재시작하고 Expo Go를 Reload합니다. 휴대폰과 PC는 같은 네트워크에서 API의 `/health/ready`에 접속할 수 있어야 합니다.

개발 모드의 API 연결 실패는 `[얼마 나옴 API 연결]` 경고에 오류 코드·서버 origin·요청 방식만 기록합니다. 비밀번호·토큰·본문·쿼리·원본 예외는 기록하지 않으며, 로그인 화면은 연결 실패/시간 초과/응답 형식 오류를 구분해 안내합니다.

```sh
npm test
npx tsc --noEmit
npx expo export --platform all --output-dir dist/monorepo-check
```

EAS 명령도 `frontend/`에서 실행합니다. `app.json`, `eas.json`, `package.json`, 잠금 파일을 이 폴더에 함께 둡니다. 원격 빌드·제출·서명은 별도 작업입니다. [Expo의 앱 디렉터리 기준 빌드 안내](https://docs.expo.dev/build-reference/build-with-monorepos/)를 따릅니다.

스토어 준비 상태는 `npm run store:check`로 검사합니다. [스토어 출시 안내](../docs/STORE-RELEASE.md)에 실제 연결·제출·기기 검증의 남은 항목을 정리했습니다. `app.config.js`는 `app.json`을 유지하면서 Android Firebase 설정 파일만 연결합니다. 로컬 `google-services.json`은 Git에서 제외하며 EAS에서는 `GOOGLE_SERVICES_JSON` 파일 환경변수를 사용합니다. 클라이언트 설정과 FCM v1 서비스 계정의 비밀 키는 서로 다릅니다.

- `app/`: Expo Router 경로 연결.
- `src/features/`: 기능별 UI·상태·API·타입·계산.
- `src/shared/`: 여러 기능에서 함께 사용하는 코드.
- `src/pages/`: 기능별 화면 구성.
- `src/App.tsx`: 전역 provider와 루트 내비게이션.
- `assets/`, `scripts/`, `tests/`: 앱 리소스·개발 스크립트·검증.
- `dist/`, `output/`: 번들·미리보기 결과. `output/`에는 기존에 추적하던 검증 산출물도 보존합니다.

공통 문서는 [상위 README](../README.md), [구조 규칙](../AGENTS.md), [프로젝트 구조](../docs/ARCHITECTURE.md)에 있습니다. 백엔드와 배포 설정은 상위 `backend/`, `deploy/`에 두며 프론트의 테스트·스크립트는 이 경계를 명시적으로 참조합니다.
