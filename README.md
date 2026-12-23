<img src="frontend/assets/store-icon.png" alt="얼마 나옴? 앱 아이콘" width="96" height="96" />

# 얼마 나옴?

**모임 끝나고 “그래서 얼마 나옴?” — 함께 쓴 돈과 나의 소비를 한곳에서.**

모임·여행의 지출을 기록하고 사람별 부담금과 주고받을 돈을 계산하는 앱입니다. 개인 가계부에 모임에서 쓴 내 몫을 함께 반영해, 일상 지출부터 월별 소비 목표까지 관리합니다. Expo 기반으로 Android·iOS·웹을 지원합니다.

[웹 서비스](https://eolmaa.com) · [프론트엔드 안내](frontend/README.md) · [백엔드 안내](backend/README.md) · [프로젝트 구조](docs/ARCHITECTURE.md)

## 주요 기능

| 기능 | 할 수 있는 일 |
| --- | --- |
| 모임 지출 | 결제자와 함께 나눌 멤버를 선택하고 균등·메뉴별 계산·비율로 분담합니다. 술값 제외와 ‘이건 내가 살게’도 지원합니다. |
| 여행 경비 | 국내·해외여행의 출발 전 지출과 일차별 경비를 모읍니다. 외화 입력과 자동·직접 입력 환율을 이용해 원화로 정산합니다. |
| 사람별 정산 | 각자의 결제액과 부담금을 반영한 송금 내역, 받을 돈·보낼 돈, 입금 확인·취소와 정산 완료를 관리하고 결과를 복사합니다. |
| 개인 가계부 | 개인 수입·지출을 기록하고, 모임·여행의 내 부담금을 달력과 내역에서 함께 확인합니다. 수입·지출 카테고리를 직접 관리할 수 있습니다. |
| 친구와 공유 | 이메일 친구 요청, 이름으로 직접 등록한 친구, 자주 만나는 친구 그룹을 관리합니다. 초대를 수락한 회원은 공유된 모임 내역을 확인합니다. |
| 소비 분석과 목표 | 개인·모임 소비를 기간·카테고리·모임별로 분석합니다. 최근 6개월 추이, 이전 기간 비교, 월별 소비 목표와 도달 알림을 제공합니다. |

로그인 후 하단 메뉴는 **모임 · 가계부 · 친구 · 소비내역 · 마이페이지**로 구성됩니다. 로그인 전에는 서비스 소개와 정산 예시를 볼 수 있고, 로그인 후에도 **마이페이지 → 서비스 정보 → 기능 설명**에서 사용법을 확인할 수 있습니다.

## 이렇게 사용합니다

1. **모임이나 여행 만들기** — 함께할 멤버와 날짜를 정합니다. 저장한 친구나 친구 그룹을 불러올 수 있습니다.
2. **지출 기록하기** — 누가 결제했는지, 누구끼리 얼마를 나눌지 입력합니다. 지출마다 부담하는 사람을 다르게 고를 수 있습니다.
3. **정산하기** — 진행 중에는 중간 정산을 확인하고, 지출 입력이 끝나면 정산 내역으로 이동합니다.
4. **입금 확인 후 마무리하기** — 멤버가 직접 송금하면 총무가 입금을 확인하고, 남은 송금이 없으면 정산을 완료합니다.
5. **내 소비 돌아보기** — 가계부와 소비내역에서 개인 지출과 모임의 내 몫을 함께 확인합니다.

### 결제액과 내 소비는 다릅니다

4명이 식사비 **120,000원**을 똑같이 나누고 내가 전액 결제했다면 다음과 같습니다.

| 구분 | 금액 |
| --- | ---: |
| 내가 결제한 금액 | 120,000원 |
| 내가 실제 부담한 소비 | 30,000원 |
| 다른 멤버에게 받을 돈 | 90,000원 |

가계부에는 내 부담금인 **30,000원**이 소비로 반영됩니다. 이후 돌려받은 90,000원은 일반 수입으로 더하지 않아 정산 때문에 소비나 수입이 중복 집계되지 않습니다.

총무는 모임의 지출·멤버·정산을 관리하고, 초대를 수락한 참여자는 공유된 내역을 조회합니다. 개인 가계부는 본인만 조회·수정합니다. 실제 송금은 앱 밖에서 진행하며, 은행·카드 거래내역 자동 수집은 제공하지 않습니다.

## 기술 구성

| 영역 | 구성 |
| --- | --- |
| 프론트엔드 | Expo SDK 58, React 19, React Native, Expo Router, TypeScript·JavaScript |
| 백엔드 | Java 21, Spring Boot 4, Spring JDBC |
| 데이터 | MySQL, Flyway 스키마 마이그레이션, Redis 기반 이메일 인증·요청 제한 |
| 배포·검증 | Docker Compose, Caddy, GitHub Actions, EAS Build |

이메일 계정으로 로그인하며 회원별 기록을 서버에 자동 저장합니다. 다른 기기에서 같은 계정으로 기록을 불러올 수 있고, 동시 저장 충돌 시 최신 기록을 다시 확인하도록 안내합니다. 공유 모임의 변경 알림은 SSE와 버전 조회를 사용합니다.

## 프로젝트 구조

하나의 Git 저장소에서 프론트엔드·백엔드·문서·배포 설정을 관리합니다.

```text
.
├── frontend/               Expo 앱·웹 프로젝트
│   ├── app/                Expo Router 경로 연결·레이아웃
│   ├── src/
│   │   ├── features/       기능별 UI·상태·API·타입·계산
│   │   ├── pages/          화면 구성과 기능 연결
│   │   ├── shared/         공통 UI·훅·유틸리티·API·테마
│   │   └── App.tsx         전역 provider·루트 내비게이션
│   ├── assets/
│   ├── scripts/
│   └── tests/
├── backend/                Spring Boot API
│   └── src/main/java/kr/jeongchongmu/
│       ├── auth/, user/, group/, friend/, ledger/, ...
│       └── global/         공통 설정·보안·예외·유틸리티
├── docs/                   기능·정책·운영·출시 문서
├── deploy/                 서버·웹 배포 설정과 스크립트
└── .github/workflows/      검사·수동 배포 워크플로
```

프론트엔드는 기능 안에서 `components`, `hooks`, `api`, `types`, `utils`를, 백엔드는 도메인 안에서 `controller`, `service`, `repository`, `dto`, `entity`를 필요한 만큼 사용합니다. 상세 규칙은 [AGENTS.md](AGENTS.md)와 [프로젝트 구조](docs/ARCHITECTURE.md)를 따릅니다.

서비스 이름은 **얼마 나옴?**입니다. 기존 저장소명, `jeongchongmu` 패키지·앱 링크 scheme, `JEONGCHONGMU_*` 환경변수는 기존 연결과 설정의 호환성을 위해 유지합니다.

## 로컬 실행

Node.js 24(CI 기준), Java 21, MySQL, Redis가 필요합니다. CI에서는 MySQL 8.4와 Redis 8을 사용합니다. MySQL에는 개발용 빈 데이터베이스와 접근 계정을 먼저 준비합니다.

### 1. 백엔드

저장소 루트에서 PowerShell로 실행합니다. DB 계정과 비밀번호는 로컬 개발 환경에 맞게 입력합니다.

```powershell
cd backend
$env:JEONGCHONGMU_DB_URL = 'jdbc:mysql://127.0.0.1:3306/jeongchongmu?connectionTimeZone=UTC'
$env:JEONGCHONGMU_DB_USERNAME = '개발용-DB-계정'
$env:JEONGCHONGMU_DB_PASSWORD = '개발용-DB-비밀번호'
$env:JEONGCHONGMU_REDIS_HOST = '127.0.0.1'
$env:JEONGCHONGMU_REDIS_PORT = '6379'
.\gradlew.bat bootRun
```

macOS·Linux에서는 `./gradlew bootRun`을 사용합니다. 최초 실행 시 Flyway가 스키마를 준비합니다. 준비 상태는 `http://127.0.0.1:8080/health/ready`에서 확인합니다.

로컬 `bootRun`은 가입 테스트용 문서를 기본 제공하므로 정식 정책 게시 없이 가입 흐름을 확인할 수 있습니다. 이메일 인증·비밀번호 재설정 메일을 받으려면 `JEONGCHONGMU_MAIL_*` SMTP 설정이 추가로 필요합니다. 자세한 내용은 [테스트 회원가입](docs/TEST-REGISTRATION.md)과 [메일·푸시 설정](deploy/README.md#smtp푸시)을 참고하세요.

### 2. 프론트엔드

별도 터미널에서 저장소 루트를 기준으로 실행합니다.

```powershell
cd frontend
npm ci
$env:EXPO_PUBLIC_API_URL = 'http://127.0.0.1:8080'
npm run web
```

모바일 개발 서버는 `frontend/`에서 `npm start`로 실행합니다. Android 에뮬레이터의 API 주소는 `http://10.0.2.2:8080`을 사용합니다. API 주소는 `frontend/.env.local`에 `EXPO_PUBLIC_API_URL`로 저장할 수도 있습니다.

실제 휴대폰에서는 PC와 같은 Wi-Fi에 연결하고, 백엔드 실행 전에 `SERVER_ADDRESS=0.0.0.0`을 설정합니다. 프론트 API 주소는 PC의 Wi-Fi IPv4 주소(`http://PC_WIFI_IP:8080`)로 바꿉니다. 휴대폰 브라우저에서 `/health/ready`에 접근되는지 먼저 확인하세요. Expo의 터널은 별도 API 서버를 공개하지 않습니다.

Expo Go에서는 앱 내 알림 목록을 사용할 수 있습니다. 실제 원격 푸시 수신은 푸시 자격 증명을 설정한 별도 앱 빌드에서 확인합니다. 기기 연결 문제와 빌드 설정은 [프론트엔드 안내](frontend/README.md)를 참고하세요.

## 검증과 배포

프론트엔드 명령은 `frontend/`에서 실행합니다.

```sh
npm test
npx tsc --noEmit
npx expo export --platform all --output-dir dist/check
```

백엔드 명령은 `backend/`에서 실행합니다.

```powershell
.\gradlew.bat clean test bootJar
```

실제 MySQL·Redis 통합 테스트는 **전용 테스트 인프라**를 지정해 실행합니다. 관련 환경변수가 없으면 해당 테스트는 생략됩니다. 설정은 [백엔드 검증 안내](backend/README.md#검증)를 참고하세요.

GitHub Actions의 **Checks**는 프론트 테스트·타입 검사·웹/Android/iOS 번들과 백엔드 테스트를 확인합니다. 운영 배포는 **Deploy Web**, **Deploy API**를 수동 실행하며, 모바일 빌드·제출은 `frontend/`에서 EAS로 진행합니다.

- [GitHub 검사와 수동 배포](docs/CI-CD.md)
- [웹 배포와 도메인 설정](docs/WEB-DEPLOYMENT.md)
- [서버·모바일 배포 설정](deploy/README.md)
- [스토어 출시 안내와 확인 항목](docs/STORE-RELEASE.md)

## 상세 문서

| 주제 | 문서 |
| --- | --- |
| 서비스 소개·사용 안내 | [시작 화면과 기능 설명](docs/HOME-HERO.md) |
| 지출 분담·정산 | [지출별 부담 멤버와 기존 기록](docs/ROUNDS.md), [정산 방식과 금액 기준](docs/SETTLEMENT-POLICY.md) |
| 친구·공유 모임 | [친구 요청](docs/FRIENDS.md), [공유 모임](docs/SHARED-GROUPS.md), [모임 변경 알림](docs/GROUP-LIVE-UPDATES.md) |
| 가계부·소비 분석 | [개인·모임 소비 연동](docs/LEDGER-INTEGRATION.md), [가계부 달력](docs/LEDGER-CALENDAR.md), [소비 차트·카테고리](docs/SPENDING-CHARTS-CATEGORIES.md), [월별 소비 목표](docs/CONSUMPTION-GOALS.md) |
| 계정·운영 | [계정 삭제](docs/ACCOUNT-DELETION.md), [관리자 안내](docs/ADMIN.md), [사용자 테스트 의견](docs/USER-TEST-FEEDBACK.md) |
| 서비스 정책 | [이용약관](docs/legal/TERMS.md), [개인정보처리방침](docs/legal/PRIVACY.md), [보유·파기 정책](docs/legal/RETENTION.md) |
