# 웹 배포와 eolmaa.com 전환

기존 Expo 앱을 웹과 모바일에서 함께 사용한다. 웹은 `https://eolmaa.com`, 새 모바일 API와 공개 정책 페이지는 `https://api.eolmaa.com`을 사용한다. 기존 `https://api.jeongchongmu.app`도 같은 API로 연결하여 설치된 앱의 호환을 유지한다. 기존 웹 페이지 접속은 새 웹 주소로 이동하며, 과거 탭의 API·해시 자산 요청은 계속 처리한다. 관리자 화면은 웹 로그인 후 마이페이지 → 관리자에서 이용한다. 관리자 API 권한 검사는 기존 서버가 수행한다.

## 처음 한 번 할 일

1. Cloudflare에서 구매한 `eolmaa.com`의 DNS에 **A / 이름 `@` / IPv4 `141.147.160.166`**과 **A / 이름 `api` / 같은 IPv4**를 추가한다. 최초 연결 확인은 **DNS only(회색 구름)**로 진행한다. 같은 이름의 충돌하는 A/AAAA/CNAME이나 기존 루트 리디렉션이 있으면 확인한다. 기존 `jeongchongmu.app` 영역의 루트·`api` 레코드도 유지한다. `www`는 이번 구성에 포함하지 않는다.
2. 기존 서버의 80/443 포트, 실행 중인 API·Caddy, `/opt/jeongchongmu/.env.production`과 `deploy/Caddyfile`을 유지한다. `PUBLIC_DOMAIN=api.jeongchongmu.app`도 유지한다. 이번 Deploy Web이 새 웹·API 호스트와 HTTPS 설정을 설치한다. 기존 서버 환경 파일이나 SSH Secrets는 이번 전환 때문에 바꾸지 않는다. 서버에서 소스를 다시 내려받거나 Node를 설치할 필요가 없다.
3. [GitHub 설정](CI-CD.md)의 Repository Variables `DEPLOY_HOST`, `DEPLOY_USER`와 Repository Secrets `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`를 등록한다. API 배포용으로 등록했다면 재사용한다. Environment Secrets를 사용하지 않는다.
4. 저장소 루트에서 변경을 커밋하고 기본 브랜치 `dev`에 푸시한다. Actions → **Deploy Web** → **Run workflow** → `dev`를 선택한다.
5. 성공 후 `https://eolmaa.com`을 열어 로그인한다. 브라우저의 로그인 저장소는 도메인별로 나뉘므로 새 주소에서는 기존 계정으로 다시 로그인한다. 회원·지출·정산 데이터는 같은 DB를 사용한다. `https://api.eolmaa.com/health/ready`도 확인한다. 관리자 계정은 마이페이지 → 관리자 또는 로그인 상태에서 `/account/admin`으로 이동한다. 달력의 날짜별 내역 같은 하위 주소를 직접 열거나 새로고침할 수 있다.

위 DNS 작업과 실제 GitHub 실행은 운영 환경에서 별도로 완료해야 한다. 코드 및 로컬 검사 성공만으로 공개 서비스 배포가 끝난 것은 아니다.

## 수정 후 배포

사용자 테스트 중에는 전역 **의견 남기기** 버튼을 표시한다. 기존 문의함으로 접수하며 관리자에서 확인한다. 테스트 종료 시 버튼을 숨기는 설정은 [사용자 테스트 의견 안내](USER-TEST-FEEDBACK.md)를 따른다.

- 화면·프론트 로직 변경: `dev` 커밋·푸시 → **Deploy Web** 실행. 사용자가 새로 접속하거나 새로고침하면 최신 웹을 받는다. 이미 열려 있는 화면은 자동으로 강제 새로고침하지 않는다.
- 백엔드 변경: **Deploy API** 실행. API 계약도 함께 바뀌면 호환되는 API를 먼저 배포한 뒤 **Deploy Web**을 실행한다.
- 네이티브 앱 변경: 기존 APK/EAS 배포 절차를 사용한다. 웹 배포가 설치된 앱 바이너리를 교체하지는 않는다. 새 preview·production 빌드는 frontend/eas.json의 api.eolmaa.com을 사용한다. EAS 환경에 같은 API URL 변수를 별도로 등록했다면 새 주소와 맞춘다.

두 수동 배포는 동일한 GitHub concurrency와 서버 잠금을 사용해 동시에 운영 구성을 바꾸지 않는다. 푸시는 검사를 실행하며 운영 배포는 버튼으로 실행한다.

웹 설치 후 서버에서 전체 스택을 수동으로 재생성할 때는 기존 Compose 파일 목록에 `-f deploy/compose.web.yml`도 포함한다. 이 옵션 없이 전체 `up`을 실행하면 프록시가 원래 API 전용 마운트로 돌아갈 수 있다. API만 배포할 때는 기존 Deploy API를 그대로 사용한다.

## 배포 동작

`checks.yml`이 테스트·타입 검사·전체 플랫폼 번들·백엔드 검사를 실행한다. **Deploy Web**에서는 웹 전용 번들을 추가로 생성한다. `EXPO_PUBLIC_API_URL=https://eolmaa.com`을 빌드에 넣고 같은 실행에서 생성한 해당 커밋의 웹 artifact만 배포한다. Expo의 `web.output=single`을 유지하며 별도 Node 서버를 운영하지 않는다. [Expo 웹 배포](https://docs.expo.dev/guides/publishing-websites/)

웹 호스트의 `/api/*`, `/public/*`, `/health/*`는 기존 API로 전달한다. 웹 API가 같은 origin을 사용하므로 운영 CORS 허용 목록을 추가할 필요가 없다. 모임 SSE 경로는 압축하지 않는다. 기타 화면 주소는 `index.html`로 연결하며, 누락된 `/assets/*`와 `/_expo/*` 파일은 HTML 대신 404를 반환한다. [Caddy SPA 안내](https://caddyserver.com/docs/caddyfile/patterns#single-page-apps-spas)

`deploy-web.sh`는 체크섬·커밋·경로·프록시 설정을 검사한 후 서버의 기존 Compose 파일 목록과 제한 설정을 보존한다. `deploy/compose.web.yml`을 덧붙여 **proxy만** 재생성한다. DB·Redis·API는 재시작하지 않는다. 프록시 재생성 중 짧은 연결 중단이 있을 수 있고 기존 SSE는 앱에서 재연결한다.

웹 파일은 `web/releases/<배포번호>`에 복사하고 `web/current` 심볼릭 링크를 전환한다. 이전에 열린 탭에서 필요한 해시 파일은 `web/shared/{assets,_expo}`에 보존한다. HTML과 공개 배포 표식은 `Cache-Control: no-cache`로 재검증한다. 서비스 워커의 오프라인 캐시는 추가하지 않는다.

공개 `deployment.json`의 커밋 일치, 관리자 하위 주소, 웹과 API의 readiness를 확인해야 성공한다. 실패하면 직전 웹 링크와 프록시 설정으로 복원을 시도하고 Actions는 실패로 종료한다. 최초 웹 배포 실패 시 원래 API 전용 프록시로 복원을 시도한다. 복원 명령도 실패하면 SSH에서 프록시 로그와 Compose 상태를 확인해야 한다. DB 복원이나 마이그레이션은 수행하지 않는다.

성공 기록은 `.last-web-deployment`, 이전 설정은 `.deploy-incoming/<배포번호>/previous-*`에 남는다. 릴리스·공유 해시 파일은 자동 삭제하지 않으므로 디스크 사용량을 관리한다. 현재 및 직전 릴리스와 열린 탭이 사용하는 해시 파일을 일괄 삭제하지 않는다.

## 현재 웹 범위와 검증

로그인·회원 기능, 모임, 지출, 가계부, 소비 목표, 관리자 화면을 기존 코드로 제공한다. 로그인은 같은 탭의 `sessionStorage`를 사용해 새로고침 시 복원하며 브라우저 종료 후 영구 로그인을 제공하지 않는다. 알림함을 사용할 수 있지만 브라우저를 닫았을 때 받는 웹 푸시·PWA 설치는 이번 범위에 포함하지 않는다.

로컬에서는 웹 프로덕션 export와 TypeScript, 프론트 테스트, 실제 Caddy 설정·HTTP 경로, Compose 병합, actionlint를 확인한다. 배포 스크립트 테스트는 폐기용 파일·Docker/curl 어댑터로 최초 설치, 업데이트, 손상 파일 거절, 설정 오류, 공개 확인 실패 시 복원을 검사한다. Windows에서는 심볼릭 링크/이동에 junction 어댑터를 사용하며 Linux CI는 실제 `ln`/`mv`를 사용한다. 브라우저 클릭·실제 SSH 배포·운영 TLS 발급·운영 계정 조작은 별도로 확인한다.

## 이전 도메인 종료 시점

이번 전환은 새 주소 추가와 웹 접속 이동이며, DB·서버 폴더·Java 패키지·앱 식별자를 바꾸지 않는다. 기존 앱의 API 주소와 Deploy API의 호환성 health check가 api.jeongchongmu.app을 사용하므로 그 DNS·등록을 당장 종료하지 않는다. 기존 앱 업데이트가 충분히 이루어진 뒤 API 배포 확인 주소, Caddy의 이전 호스트·이동 규칙 및 서버 PUBLIC_DOMAIN/PUBLIC_BASE_URL을 함께 새 주소로 정리하고 이전 도메인을 종료한다.

## 브라우저 파비콘

Expo는 app.json의 web.favicon에서 새 마스코트 아이콘을 생성한다. 워크플로는 export 후 `node scripts/version-web-favicon.cjs <dist 출력 경로>`를 실행하여 아이콘 내용의 해시가 붙은 `/assets/brand/favicon-<hash>.ico`를 만들고 HTML의 아이콘 링크를 갱신한다. 이미지가 바뀌면 주소도 바뀌므로 이전 `/favicon.ico` 캐시와 구분된다. 이 파일은 다른 공유 자산과 함께 보존되어 이미 열린 탭에서도 계속 접근할 수 있다.
