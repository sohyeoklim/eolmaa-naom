## Links

- [GitHub](https://github.com/sohyeoklim)

## 대표 프로젝트

### 01. [LuckyDrop — 티켓 기반 상품 추첨 서비스](https://github.com/sohyeoklim/LuckyDrop_BE_up)

티켓으로 상품 드로우에 응모하고 추첨 결과를 확인하는 서비스입니다. 기존 프로젝트를 확장하며 실시간 상태 전달과 동시 응모 처리, API 검증 자동화를 구현했습니다.

**요약**

- 드로우 상태와 개인 알림을 **SSE로 전달**하고, **Redis Pub/Sub으로 드로우 상태 이벤트를 서버 간 전파**하도록 구현
- **MySQL 원자적 증가 연산으로 동시 응모 시 Lost Update를 방지**하고, k6 최대 동시 사용자 **300명·약 4,400건 요청**에서 응모 기록·누적 횟수·티켓 차감의 정합성 검증
- 응모 성공·티켓 부족·중복 요청을 **Playwright API 테스트로 검증**하고, **GitHub Actions에서 변경 시 자동 실행**하도록 구성

`Java 21` · `Spring Boot` · `Spring Data JPA` · `MySQL` · `Redis Pub/Sub` · `SSE` · `k6` · `Playwright` · `GitHub Actions`

[Backend Repository 보기 →](https://github.com/sohyeoklim/LuckyDrop_BE_up) &nbsp;·&nbsp; [Frontend Repository 보기 →](https://github.com/sohyeoklim/LuckyDrop_FE_up)

---

### 02. [얼마 나옴 — 모임·여행 공동 지출 정산 서비스](https://github.com/sohyeoklim/eolmaa-naom)

모임과 여행의 공동 지출을 기록하고, 멤버별 부담 금액과 정산 내역을 관리하는 서비스입니다. Spring Boot 백엔드와 Expo 앱을 개발하고 있습니다.

**요약**

- 모임·정산 변경 사항을 **트랜잭션 커밋 이후 SSE로 전달**하고, 멤버 화면에서 변경 감지와 최신 내역 확인 흐름 구현
- 회원별 기록의 **저장 버전을 검증**해 동시 수정 시 기존 데이터를 덮어쓰지 않도록 처리
- **세션과 모임 멤버 권한을 검사**해 공유 기록 접근을 제어하고, 권한 해제 시 SSE 연결을 종료하도록 구현

`Java 21` · `Spring Boot` · `JDBC` · `MySQL` · `Flyway` · `SSE` · `React Native` · `Expo` · `TypeScript`

[Repository 보기 →](https://github.com/sohyeoklim/eolmaa-naom)

---

## 기술 경험

- **Backend**: Java, Spring Boot, Spring Data JPA, JDBC
- **Data & Messaging**: MySQL, Redis Pub/Sub, SSE
- **Test & Automation**: k6, Playwright API Test, GitHub Actions
- **Infrastructure**: Oracle Cloud, Docker, Docker Compose, Caddy, Cloudflare

