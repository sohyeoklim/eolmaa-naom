# 정총무 프론트엔드

Expo 앱과 웹의 프로젝트 루트는 이 `frontend/` 폴더입니다. Git 저장소는 상위 `정총무/` 하나를 사용합니다.

저장소 루트에서 처음 실행할 때:

```sh
cd frontend
npm ci
npm start
```

이미 의존성이 설치되어 있으면 `frontend/`에서 `npm start`만 실행합니다. 웹은 `npm run web`입니다. 로컬 API 주소는 이 폴더의 `.env.local`에 `EXPO_PUBLIC_API_URL`로 설정합니다. 환경 파일은 Git에서 제외합니다.

```sh
npm test
npx tsc --noEmit
npx expo export --platform all --output-dir dist/monorepo-check
```

EAS 명령도 `frontend/`에서 실행합니다. `app.json`, `eas.json`, `package.json`, 잠금 파일을 이 폴더에 함께 둡니다. 원격 빌드·제출·서명은 별도 작업입니다. [Expo의 앱 디렉터리 기준 빌드 안내](https://docs.expo.dev/build-reference/build-with-monorepos/)를 따릅니다.

- `app/`: Expo Router 경로 연결.
- `src/features/`: 기능별 UI·상태·API·타입·계산.
- `src/shared/`: 여러 기능에서 함께 사용하는 코드.
- `src/pages/`: 기능별 화면 구성.
- `src/App.tsx`: 전역 provider와 루트 내비게이션.
- `assets/`, `scripts/`, `tests/`: 앱 리소스·개발 스크립트·검증.
- `dist/`, `output/`: 번들·미리보기 결과. `output/`에는 기존에 추적하던 검증 산출물도 보존합니다.

공통 문서는 [상위 README](../README.md), [구조 규칙](../AGENTS.md), [프로젝트 구조](../docs/ARCHITECTURE.md)에 있습니다. 백엔드와 배포 설정은 상위 `backend/`, `deploy/`에 두며 프론트의 테스트·스크립트는 이 경계를 명시적으로 참조합니다.
