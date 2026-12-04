# 모임·정산 변경 알림

총무의 저장이 완료되면 모임 상세·중간/최종 정산을 보고 있는 멤버에게 SSE로 변경을 알린다. 총무의 작성 중인 폼에는 적용하지 않는다.

## 화면 흐름

1. 멤버 화면은 조회 당시의 스냅샷을 유지한다. 전역 공유 목록이 갱신돼도 읽고 있던 금액을 안내 없이 바꾸지 않는다.
2. 서버 버전이 화면 버전과 다르면 ‘총무가 모임·정산 내역을 수정했어요’ 안내를 표시한다.
3. ‘최신 내역 확인’으로 현재 데이터를 다시 읽는다. 여러 번의 수정은 한 안내로 모인다. 조회 성공 전에는 기존 금액의 공유·복사와 화면 내부 이동을 막는다.
4. 실패 시 기존 화면과 안내를 유지하며 재시도를 제공한다. 안내를 닫고 이전 금액으로 돌아갈 수는 없지만 모임 목록으로 나갈 수는 있다.
5. 갱신 도중 추가 수정이 있으면 재연결 시 다시 감지한다. 참여 해제·총무 인계로 조회 상태가 바뀌면 화면을 차단하고 모임 목록으로 안내한다.

## API와 저장 시점

- `GET /api/shared-groups/{id}/events`: Bearer 인증 SSE. 응답은 `text/event-stream`, `Cache-Control: no-store, no-transform`이다.
- `group-version`에는 `groupId`, `version`만 포함한다. 금액·지출 원장·회원 ID·토큰을 전송하지 않는다.
- `access-revoked`는 세션 만료·접근 권한 해제를 알리고 연결을 닫는다.
- `GET /api/shared-groups/{id}/version`: 같은 권한 검사 후 `groupId`, `version` 반환.
- 기존 모임 상세·공유 목록의 멤버 응답에는 `sharing.version`을 추가한다. 버전은 총무 식별값과 해당 모임 원본의 해시다. JSON 객체 키 순서·다른 모임·개인 친구 목록 변경은 영향을 주지 않는다.
- `AccountDataRepository`는 원장 저장 트랜잭션 안에서 `AccountDataChanged`를 발행한다. `GroupChangeStream`은 `@TransactionalEventListener`로 커밋 후에만 처리한다. 실패·롤백된 저장은 발송하지 않는다. 현재 버전 조회는 별도의 읽기 트랜잭션을 사용한다.
- 기존 `expectedRevision` 충돌 검사와 총무·멤버 권한 검사를 유지한다. 멤버는 기존처럼 원장 수정·입금 확인을 할 수 없다. SSE 수신 여부를 저장 허용 근거로 사용하지 않는다.

## 연결과 운영

- 웹·Android·iOS에서 [Expo streaming fetch](https://docs.expo.dev/versions/latest/sdk/expo/#expofetch-api)를 사용한다. 토큰은 헤더로 보내고 URL에 넣지 않는다. 추가 라이브러리·DB 테이블·마이그레이션은 없다.
- 화면에 포커스가 있고 앱이 활성 상태일 때 연결한다. 화면 이탈·앱 비활성·로그아웃 시 연결과 타이머를 정리한다. 이전 세션의 늦은 응답은 적용하지 않는다.
- 서버 연결은 2분 후 종료하고 클라이언트가 다시 연결한다. 실패 후 재시도는 1초부터 최대 15초까지 증가한다. 45초간 응답이 없으면 연결을 다시 만든다.
- 서버는 15초마다 세션·멤버 권한·현재 버전을 재확인한다. 같은 인스턴스의 계정 저장은 커밋 이벤트로 바로 확인하고, 다른 서버 인스턴스의 저장·권한 변경은 이 주기에서 확인한다. 서버 간 즉시 전파용 Redis Pub/Sub는 이번 범위에 포함하지 않는다.
- SSE 연결 실패 중에는 활성 화면이 15초마다 버전 API를 확인한다. 최초 확인 전과 변경 감지 후에는 공유·복사를 막는다. 앱 복귀 시에도 재연결·버전 확인을 수행한다.
- 사용자당 8개, 인스턴스당 2,000개 연결로 제한하고 종료·오류 시 정리한다. 연결 오류에 토큰과 원장 내용을 기록하지 않는다.
- 배포 Caddy는 이벤트 경로를 압축 대상에서 제외한다. SSE 응답은 프록시가 즉시 flush한다. 근거: [Caddy streaming](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#streaming).

## 검증

- `frontend/tests/shared-group-updates.test.js`: 프레이밍, 인증 헤더, 재연결·정리, 확인 전 스냅샷 유지, 연속 수정, 조회 실패·재시도, 이전 연결 무시, 권한 해제.
- `GroupChangeStreamTest`: 실제 원장 저장 이벤트의 커밋·롤백, 초기 버전, 재연결·연결 제한, 세션 만료·권한 해제, 버전 해시.
- `SharedGroupAccessTest`: 실제 H2 원장·공유 관계를 사용한 총무 HTTP 저장 → 멤버 SSE 수신 → 새 상세 버전 조회. 충돌한 저장이 이벤트를 보내지 않는지도 확인한다.

```sh
# 저장소 루트에서 시작
cd frontend
npm test
npx tsc --noEmit
npx expo export --platform all --output-dir dist/sse-group-updates
```

```powershell
cd backend
.\gradlew.bat test --console=plain
```

실제 Android/iOS 기기와 배포 프록시를 거친 두 계정 동시 사용은 별도 확인이 필요하다. 브라우저 클릭 테스트는 수행하지 않는다.
