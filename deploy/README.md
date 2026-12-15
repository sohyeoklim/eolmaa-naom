# 배포 준비 및 실행

2026-12-14 스토어 준비 점검: 새 API·웹·정식 정책·웹 삭제 주소의 공개 HTTPS 응답과 가입 가능 상태를 확인했다. EAS 프로젝트와 Firebase Android 클라이언트 연결을 완료했다. 신규 고객지원 페이지와 삭제 안내 보완은 로컬 변경이며 배포가 필요하다. 실제 최신 상태·남은 자격 증명·기기 QA는 [스토어 출시 안내](../docs/STORE-RELEASE.md)를 우선 참고한다. 아래 과거 준비 기록의 미완료 표시는 해당 기록 당시의 상태다.

GitHub의 `dev` 푸시 자동 검사와 버튼으로 실행하는 API·웹 배포 설정을 추가했다. 웹 최초 연결과 배포는 [웹 배포 안내](../docs/WEB-DEPLOYMENT.md)를 따른다. GitHub 기본 브랜치·서버 접속 Variables/Secrets 등록과 실제 Actions 첫 실행은 [GitHub 검사와 수동 배포](../docs/CI-CD.md)를 따른다. 기존 수동 배포 방법은 아래에 유지한다.

현재 운영 서버에서 API 기동과 V35 마이그레이션 적용을 확인했다. 웹 공개는 DNS 연결과 첫 Deploy Web 실행이 남아 있으며, EAS/Apple/Google 개발자 계정 연결과 공개 서비스 전체 검증은 별도다. 가입 정책은 만 14세 이상이며 법정대리인 동의 기능은 제공하지 않는다. 실제 회원 탈퇴·지정 총무 인계·계정 정보 삭제는 구현했고, 공동 기록의 보유 기간과 운영 백업·정기 파기 절차는 확정해야 한다. 서버를 기동했다고 스토어 출시가 가능한 것은 아니다.

현재 서버는 **Oracle Ubuntu ARM64 VM + Cloudflare DNS**를 사용한다. 새 웹 도메인은 `eolmaa.com`, 새 모바일 API와 공개 안내 페이지는 `api.eolmaa.com`이다. 기존 `api.jeongchongmu.app`은 설치된 앱을 위해 유지한다. DNS 두 레코드와 Deploy Web을 통한 전환은 [웹 배포 안내](../docs/WEB-DEPLOYMENT.md)를 따른다. 웹 첫 공개 배포는 DNS 설정 후 Deploy Web으로 진행한다. 아래 AWS·Lightsail 문서는 이전 인프라 검토와 대안 구성 자료다. EC2 서버 준비·앱 연결 순서는 [AWS 모바일 배포](AWS-MOBILE.md), 자동 백업·복원은 [백업 안내](BACKUP.md)를 따른다.

이후 확인한 월 서버 예산은 1만~2만원이다. `c7i-flex.large`의 장기 비용이 예산을 넘으므로 **Lightsail 2GB 월 $12**를 비용 절감 후보로 검토한다. 기존 4GB 설정은 유지하고 선택적인 [2GB 서버 구성](SMALL-SERVER.md)을 추가했다. 실제 서버 종류·리전·무료 크레딧 적용과 원화 총액은 아직 확정/검증하지 않았다.

## 준비된 구성

모임 SSE 이벤트 경로는 `Caddyfile`에서 압축 대상에서 제외한다. 백엔드는 `text/event-stream`과 `Cache-Control: no-store, no-transform`으로 응답한다. SSE 코드 배포 시 API와 프록시 설정을 함께 반영한다. 연결·재시도·다중 인스턴스 동작은 [모임 변경 알림](../docs/GROUP-LIVE-UPDATES.md)을 참고한다.

- `backend/Dockerfile`: Java 21 실행 이미지, 비루트 API 사용자, 최신 서버 JAR.
- `compose.yml`: MySQL 8.4, 비밀번호가 필요한 휘발성 Redis 8, 읽기 전용 API 컨테이너, 선택적 Caddy HTTPS 프록시. DB/Redis 포트를 호스트에 공개하지 않는다.
- `production.env.example`: 비밀값 없는 설정 양식. 실제 값은 `.env.production`처럼 Git에서 제외되는 파일에 둔다.
- `check-config.cjs`: 기본 비밀번호/가짜 도메인/불완전 SMTP 및 TLS 조합 거절. 실제 비밀값을 출력하지 않는다.
- `compose.smoke.yml`, `smoke-test.ps1`: 별도 로컬 폐기용 DB와 `example.test` 계정만 사용하는 점검. **운영 배포에 smoke override를 사용하지 않는다.**
- API `/health/live`, `/health/ready`와 관리자 `/api/service/admin/readiness`는 인프라 연결과 출시 준비 상태를 구분한다.
- Docker 로그는 `local` 드라이버의 10MB × 3개 회전으로 제한한다. `backup-db.sh`·`restore-db.sh`와 systemd 타이머는 DB 백업·빈 DB 복원을 준비하며, 실제 서버 설치·S3 외부 보관·복구 훈련 완료와는 구분한다.

## 서버 배포

명령은 프로젝트 루트에서 실행한다. Java 21과 Docker Compose가 필요하다.

```powershell
cd backend
./gradlew.bat bootJar
cd ..
Copy-Item deploy/production.env.example .env.production
```

`.env.production`에 실제 소유한 `PUBLIC_DOMAIN`, `PUBLIC_BASE_URL`, 서로 다른 16자 이상 DB/루트/Redis 비밀번호를 설정한다. 특수문자가 있는 환경변수 값은 dotenv 규칙에 맞게 작은따옴표 등으로 보호한다. 실제 비밀번호를 Git·채팅·명령행 인수에 넣지 않는다.

```powershell
node deploy/check-config.cjs .env.production
docker compose --project-name jeongchongmu-prod --env-file .env.production -f deploy/compose.yml --profile public up -d --build
docker compose --project-name jeongchongmu-prod --env-file .env.production -f deploy/compose.yml ps
```

실제 실행 전 해당 서버로 DNS가 향하고 80/443 포트가 열려 있어야 한다. Caddy가 인증서를 발급받을 수 있는 실제 도메인이 필요하다. [공식 HTTPS 프록시 안내](https://caddyserver.com/docs/quick-starts/reverse-proxy).

공개 경로는 실제 도메인의 `/public/terms`, `/public/privacy`, `/public/delete-account`다. 이 경로를 스토어 콘솔에 등록하고 외부 네트워크에서 확인해야 한다. `/health/ready`의 UP은 DB와 Redis 연결을 뜻하며 정책·탈퇴·메일/푸시·실기기 QA 완료를 뜻하지 않는다.

MySQL 데이터는 프로젝트 전용 볼륨에 보관한다. 운영 볼륨을 삭제하거나 초기화하지 않는다. 백업 스크립트와 검증 절차는 [백업 안내](BACKUP.md)에 있으며 실제 서버 타이머 설치·외부 보관·항목별 보유·파기 계획은 별도 확정해야 한다. 현재 DB/Redis 통신은 한 Docker 호스트의 비공개 네트워크 구성이다. 외부 관리형 DB/Redis로 바꿀 때는 해당 서비스의 인증/TLS 및 인증서 검증을 설정해야 한다.

## 최초 관리자

기존 회원의 실제 회원 코드가 있으면 `ADMIN_USER_IDS`에 지정할 수 있다. 새 DB에서만 최초 운영자 준비가 필요하면 네 값 `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`, `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_NICKNAME`을 모두 설정한다. 기본 계정/비밀번호는 없으며 기존 이메일이면 비밀번호가 일치해야 한다.

최초 생성 후 네 값을 비우고 API 컨테이너를 다시 생성한다. 관리자 역할은 DB에 남는다. 앱의 마이페이지 → 관리자로 들어가 운영 정보, 정책, 공지/FAQ, 필터, 문의/신고 및 출시 준비 점검을 확인한다. 일반 회원 약관 동의 이력을 운영자가 임의 생성하지 않는다.

## SMTP·푸시

SMTP 587 STARTTLS는 `MAIL_SSL=false`, `MAIL_STARTTLS=true`, 일반적인 465 implicit TLS는 `MAIL_SSL=true`, `MAIL_STARTTLS=false`다. 실제 제공자의 설정을 따른다. `MAIL_HOST/PORT/USERNAME/PASSWORD/FROM`을 완성한 후 실제 소유 이메일로 수신 테스트한다. 설정만으로 전달 성공으로 표시하지 않는다.

푸시는 `PUSH_ENABLED`, 필요한 경우 `EXPO_ACCESS_TOKEN`, 실제 EAS 프로젝트와 APNs/FCM 자격 증명 및 앱 기기 등록이 필요하다. 앱 알림 설정 저장과 실제 원격 수신은 별도다. 이 작업에서 실제 메일·푸시를 발송하지 않았다.

## 모바일 빌드

모바일·웹 앱 프로젝트 루트는 저장소의 `frontend/`다. `frontend/eas.json`, `frontend/app.json`과 package/lock 파일을 함께 사용한다. 아래 모바일 빌드·라이선스 명령은 저장소 루트에서 별도 터미널을 열고 `cd frontend`로 이동한 뒤 실행한다. Expo GitHub 연동 빌드를 사용한다면 해당 앱의 base directory도 `frontend`로 지정한다. [Expo 모노레포 빌드 안내](https://docs.expo.dev/build-reference/build-with-monorepos/).

`frontend/eas.json`에 development/preview/production 환경과 APK/AAB 프로필이 준비되어 있다. 실제 EAS 프로젝트 연결·개발자 계정·식별자 소유권·서명은 별도 설정한다.

Expo 대시보드의 해당 EAS 환경에 `EXPO_PUBLIC_API_URL`을 실제 API의 HTTPS 루트 주소로 등록한다. 로컬에서도 같은 값을 설정하여 먼저 확인할 수 있다.

현재 preview·production의 공개 API 루트는 `frontend/eas.json`에 `https://api.eolmaa.com`으로 지정했다. 새 호스트는 도메인 전환 Deploy Web 이후 사용 가능하다. 같은 이름의 EAS 환경변수를 따로 관리한다면 값이 일치하는지 확인한다. API의 실제 HTTPS 연결이 준비되기 전에는 이 설정만으로 앱 연결이 성공하지 않는다. development는 기존 로컬 설정을 유지한다.

```powershell
# 저장소 루트에서 시작
cd frontend
$env:EAS_BUILD_PROFILE='production'
# EXPO_PUBLIC_API_URL에는 실제 HTTPS API를 지정한 뒤 아래를 실행
node scripts/check-mobile-release-config.cjs
npx eas-cli build --platform android --profile production
npx eas-cli build --platform ios --profile production
```

표준 EAS `eas-build-pre-install` 훅은 API 주소 누락/loopback/예시 도메인/자격증명 포함 URL 및 갱신되지 않은 라이선스 스냅샷을 거절한다. 로컬 Expo 개발은 막지 않는다. [공식 빌드 훅 안내](https://docs.expo.dev/build-reference/npm-hooks/). 커스텀 EAS workflow는 해당 검사를 직접 호출해야 한다.

스토어 다운로드 URL은 실제 앱 등록 후 관리자 버전 정책에 입력한다. App Privacy/Data safety, 공개 정책/삭제/지원 URL, 연령·콘텐츠 등급, 심사 계정과 설명, 최종 SDK·권한·Privacy Manifest·Pods/AAR 고지를 실제 릴리스 빌드로 확인한다. 가입 14세 정책과 스토어 콘텐츠 등급은 별개다.

## 라이선스 재생성

의존성이나 네이티브 포함 범위를 변경하면 다음 순서로 갱신한다. 소스맵은 검사 자료이며 스토어 사용자에게 공개하지 않는다.

```powershell
# 저장소 루트에서 시작
cd frontend
npx expo export --platform all --source-maps --output-dir dist/license-export
npx expo-modules-autolinking resolve --platform android --json > dist/autolink-android.json
npx expo-modules-autolinking resolve --platform ios --json > dist/autolink-ios.json
npx expo-modules-autolinking react-native-config --platform android --json > dist/autolink-react-native.json
npx expo-modules-autolinking react-native-config --platform ios --json > dist/autolink-react-native-ios.json
node scripts/native-license-inventory.cjs dist/license-export
npm run licenses
```

현재 네이티브에 포함되는 패키지 56개와 폰트 1개의 고지를 확인했다. 빌드 도구 3개의 원문 누락은 네이티브 소스맵/연결 목록에서 미포함임을 확인해 별도로 분류했다. 실제 IPA/AAB의 추가 네이티브 종속성 검토까지 완료했다고 간주하지 않는다.

## 현재 출시 전 남은 일

공동 정산 기록과 백업의 보유·파기 절차 및 최종 법적 문서 게시, 실제 도메인/개발자 계정/서명, 메일·푸시 실수신, 실제 기기 QA와 콘솔 입력이다. 운영자 이름과 공개 연락처는 문서 게시 준비 안내에 정리되어 있다. 이들은 실제 운영 정보와 정책 확인이 필요하며 자동으로 준비 완료로 처리하지 않는다.

2026-12-06 점검: 전용 MySQL 8.4·Redis 8에서 백엔드 전체 173개가 생략 없이 통과했고, 별도 빈 스키마의 V25→V34 업그레이드 검증 1개도 통과했다. 회원·인증·계정 원장의 모든 버전·공유 멤버 및 금액 원본 보존, 폐기 백업 테이블 제거, 재시작 시 마이그레이션 미반복을 확인했다. 상세 결과와 현재 배포 차단 항목은 [최신 QA](../docs/release/qa.md)를 참고한다.

현재 Caddy 구성은 API만 전달하므로 웹 앱을 함께 제공하려면 Expo 웹 빌드의 정적 호스팅과 SPA 경로 처리가 필요하다. 웹·API를 다른 출처로 제공한다면 `WebConfig`의 로컬 전용 CORS 허용 목록을 운영 웹 주소에 맞춰 구성해야 한다. 별도 도메인의 운영 웹 연결이 이미 준비된 것으로 간주하지 않는다.

인증 메일은 이미지 다운로드 없는 HTML 디자인과 UTF-8 텍스트 대체 본문을 함께 전송한다. 이메일 인증·비밀번호 재설정 목적을 구분하고 6자리 인증번호와 발급 후 10분 유효 안내를 표시한다. MIME 직렬화와 로컬 렌더링은 검증했으나 실제 SMTP 실수신·스팸함·메일 앱별 표시는 별도로 확인한다. SMTP 발송 실패는 민감값 없는 경고 로그로 남기며 현재 영속 재시도 큐나 관리자 실패 목록은 없다.
