# 마이페이지·출시 준비 API

기준: 2026-12-03. JSON 객체/목록을 직접 반환한다. 인증은 `Authorization: Bearer <서버 세션 토큰>`. 모든 회원 식별은 서버 세션 기준이며 임의 `userId`로 접근 범위를 바꾸지 않는다. 공개 API 외에는 401, 일반 회원의 관리자 호출은 403. 신규 서비스 응답 필드는 camelCase이며 알림 종류 키는 고정된 식별자다. DB 컬럼명과 응답 필드명은 다를 수 있다.

## 공개 경로

| 메서드·경로 | 요청/응답 | 인증 |
| --- | --- | --- |
| GET `/api/service/legal` | `{documents:[{id,type,version,title,body,required,reconfirm,published,effectiveAt}],operator,registrationReady}`. 시행 중인 문서만 documents에 포함 | 없음 |
| GET `/api/service/legal/{type}?version=` | `terms/privacy/optional_profile`의 현재 또는 게시된 지정 버전. 게시된 현재 문서가 없고 version을 생략하면 **미게시 초안**을 published:false로 반환 | 없음 |
| GET `/api/service/articles?type=notice\|faq&category=&search=` | 공개 게시글 목록. `id,articleType,title,body,category,sortOrder,pinned,createdAt,updatedAt`. 최대 200건 | 없음 |
| GET `/api/service/articles/{id}` | 공개 게시글 상세. 비공개/없는 글은 404 | 없음 |
| GET `/api/service/version?platform=ios\|android&current=1.0.0` | 미설정 시 `{configured:false,required:false,available:false}`. 설정 시 `latestVersion,minimumVersion,storeUrl,message,required,available` 포함 | 없음 |
| GET `/public/terms` · `/public/privacy` | 로그인 불필요한 독립 HTML 문서. version 쿼리 지원. 초안은 미시행 표시 | 없음 |
| GET `/public/delete-account` | 독립 HTML 본인 확인·삭제 요청·상태 안내. 토큰/비밀번호를 URL/영구 저장소에 보관하지 않음 | 페이지는 공개, 조회/접수는 로그인 필요 |

외부 도메인은 아직 지정·배포하지 않았다. 실제 API 도메인의 위 경로를 HTTPS로 공개한 뒤 콘솔 URL에 등록해야 한다. 로컬 경로를 인터넷 공개가 완료된 URL로 간주하지 않는다.

## 회원 기능

프로필 사진 등록·조회·삭제 API `/api/service/profile/image`는 제거했으며 404를 반환한다. 문의 첨부 이미지 API는 유지한다.

| 메서드·경로 | 요청 | 응답/동작 |
| --- | --- | --- |
| GET `/api/service/profile` | 없음 | 기존 내 사용자 필드 + `admin`. 프로필 이미지 필드는 반환하지 않음 |
| GET `/api/service/consents` | 없음 | `documents,acceptedDocumentIds,history`. history는 문서 ID/유형/버전 및 최근 수락/철회 시각. 모든 변경 이벤트는 별도 DB 테이블에 보존 |
| POST `/api/service/consents` | `{consents:[{documentId,accepted:true\|false}]}` | 현재 문서에 실제 동의/철회 후 상태 반환. 변경 없는 재전송은 이벤트 중복 생성 안 함. 선택 프로필 철회 시 선택 프로필 값 삭제 |
| GET/POST `/api/service/notification-settings` | POST는 아래 6개 키의 boolean을 **모두** 전달 | 회원 설정 조회/저장. 재로그인 후 유지. 미저장 계정은 각 종류 기본 true |
| GET `/api/service/tickets` | 없음 | 내 문의 요약 목록 `id,ticketType,title,status,createdAt,updatedAt` |
| POST `/api/service/tickets` | 아래 문의 예시 | `{id}`. 같은 회원·requestId는 기존 문의 ID 반환. 입력/이미지 오류 시 전체 트랜잭션 롤백 |
| GET `/api/service/tickets/{id}` | 없음 | 본인 문의 본문/연락처/상태/`replies:[{body,createdAt}]`/이미지 data URI 목록. 타인 문의 404 |
| GET `/api/service/blocks` | 없음 | 내 차단 목록 `id`(차단 해제 대상), `nickname,createdAt` |
| POST `/api/service/blocks` | `{groupId,memberId}` 또는 `{friendId}` | 실제 관계 확인 후 차단. 새 친구/초대 제한 및 기존 친구 연결 정리. 공동 기록 유지 |
| POST `/api/service/blocks` | `{targetId,remove:true}` | 본인 차단 관계만 해제. 없어도 성공 |
| GET `/api/service/reports` | 없음 | 내가 접수한 신고의 `id,reason,status,resolution,createdAt,updatedAt`. 다른 신고자 정보 없음 |
| POST `/api/service/reports` | `{groupId,memberId?,expenseId?,reason,detail,requestId}` | 실제 접근 가능한 모임/대상인지 확인하고 `{id}`. 이유: harassment/privacy/spam/inappropriate/fraud/other. 동일 회원·requestId 중복 방지 |
| GET `/api/service/deletion` | 없음 | `request,ownedGroups:[{id,eventId,name,members,successors:[{memberId,nickname}]}],archiveCount,joinedGroups,policyReady:true,policyVersion,notice,deletes,preserves`. 참여 수락한 활성 회원만 인계 후보 |
| POST `/api/service/deletion` | `{password,confirmed:true,successors:{"공유모임ID":"멤버ID"}}` | 재인증 후 모든 모임의 지정 대상 검증, 즉시 인계·알림, 나머지 기록 별도 보관, 개인정보·모든 세션 삭제. 전체 트랜잭션. 성공 `{id,status:"completed",message}`, 누락·변경·잘못된 인계 대상은 409. 탈퇴한 세션 재사용은 401 |
| GET `/api/service/settlements` | 없음 | `{items:[{id,name,completed,closed,valid,pay,receive,transfers}],pay,receive}`. 서버 기존 계산기 사용. 합계 및 회원별 pay/receive는 원 단위 정수 문자열 |
| GET `/api/service/groups/archive` | 없음 | 본인이 나간 모임의 나간 시점 읽기 전용 JSON 사본 목록. `leftAt` 포함 |
| POST `/api/service/groups/{id}/leave` | `{}` | 일반 모임원만 가능. 사본 저장 후 회원 조회 연결 해제. 과거 금융 기록은 총무 원본에 유지. 재요청은 같은 사본이면 성공 |
| GET `/api/service/groups/{id}/successors` | 없음 | 총무만 현재 인계 가능한 회원 `memberId,nickname` 조회 |
| POST `/api/service/groups/{id}/transfer` | `{memberId}` | 총무가 현재 모임원을 명시적으로 지정. 원본 계정/이벤트 이동, 원래 총무는 모임원 전환. 금액·분담·입금·참여자 ID 유지 |

알림 설정 키:

```json
{"invitation":true,"group_change":true,"settlement_request":true,"settlement_complete":true,"reminder":true,"service_notice":true}
```

`group_change`: member_joined/interim_changed. `settlement_request`: final_requested/interim_requested/payment_confirmed/payment_voided/ready_to_finalize. `settlement_complete`: settlement_finalized. `reminder`: settlement_reminder. 마케팅 종류는 없다. OS 권한/기기 푸시 등록은 기존 `/api/notifications/device`와 별도다. 모든 종류를 반드시 원격 푸시로 발송한다는 뜻이 아니며, 실제 기존 알림의 pushEnabled 및 서버 연동 상태를 따른다.

문의 요청 예시:

```json
{
  "type":"bug",
  "title":"문의 제목",
  "body":"비밀번호·인증 코드·타인 개인정보를 제외한 설명",
  "contact":null,
  "appVersion":"1.0.0",
  "osName":"android",
  "requestId":"클라이언트가 한 번 생성하고 재시도에도 유지하는 키",
  "images":[]
}
```

type: service/account/group/settlement/bug/improvement/other. 제목 160자, 본문 5,000자, 연락 이메일 254자. 이미지 최대 3장, 각 2MB, JPG/PNG. 앱 버전·OS는 선택이며 허용 형식 외 값은 진단 데이터로 보관하지 않는다. 문의/신고 생성은 회원별 시간당 10회. 첨부는 별도 공개 URL로 제공하지 않는다.

## 변경한 기존 인증·저장 계약

지출의 `alcoholSplit:true`는 기본 분할 방식에 추가하는 술값 제외 조건이다. `items`의 마지막 항목은 술값의 균등 분담·제외 멤버이고, 앞 항목은 공동 비용의 균등·직접 금액·비율·구간별 분담이다. 프론트에서 최종 항목 금액을 계산해 저장하며 서버는 기존 `items`만 검증·정산하므로 술값을 이중 가산하지 않는다. 과거 `splitMode:"alcohol"` 기록은 읽기·정산을 유지하고 수정 화면에서 새 조건으로 해석한다. DB 마이그레이션은 추가하지 않는다.

친구 요청은 `POST /api/member-friends/requests`에 `{email:"가입 이메일"}`을 보낸다. 목록 응답에 `requestStatus: sent|outgoing|incoming|friends`를 추가한다. 회원 코드 요청은 사용하지 않는다. 인증 계정당 최근 1분 5회·24시간 20회 시도 제한, 거절·취소·연결 해제 후 동일 상대와 양방향 24시간 재요청 제한을 적용한다. 중복/역방향 요청은 자동 수락하지 않는다. 차단은 기존 `/api/service/blocks`와 연동한다. 새 테이블은 Flyway V27이다. [상세 정책·API](../FRIENDS.md).

모임 멤버 관리의 연결 해제 요청 API:

| 경로 | 대상·동작 |
| --- | --- |
| GET `/api/shared-groups/{groupId}/disconnect-requests` | `role`, `requests` 반환. 총무는 현재 대기 목록, 멤버는 본인 현재 연결의 가장 최근 요청만 조회 |
| POST `/api/shared-groups/{groupId}/disconnect-requests` | 요청 본문에 대상 지정 불필요. 인증 계정의 본인 연결에서 해제 요청 생성. `{id,status}` 반환 |
| POST `/api/shared-groups/{groupId}/disconnect-requests/{id}/decision` | 현재 총무만 `{approve:true|false}`로 처리. `{id,status}` 반환 |

상태는 `pending`, `approved`, `rejected`, `cancelled`다. `cancelled`는 연결이 바뀌어 과거 요청을 적용하지 않은 경우다. 요청 객체는 `id,memberId,status,requestedAt,resolvedAt`을 제공하고, 총무에게만 `requesterName`을 제공한다. 새 요청 테이블은 Flyway V26을 적용한다. 승인 여부와 무관하게 공동 지출·정산 원장은 유지한다. [권한·검증 상세](../SHARED-GROUPS.md#연결-해제-요청).

공유 모임 조회의 멤버 응답에 `sharing.version`을 추가한다. `GET /api/shared-groups/{id}/events`는 Bearer 인증 SSE, `GET /api/shared-groups/{id}/version`은 권한 검사 후 현재 버전 조회다. 이벤트는 커밋 후 `groupId,version`만 전달하며, 상세 데이터는 기존 조회 API를 사용한다. 운영·오류 처리는 [모임 변경 알림](../GROUP-LIVE-UPDATES.md)을 참고한다.

POST `/api/auth/register`:

```json
{
  "email":"본인 이메일",
  "password":"문자와 숫자를 포함한 8자 이상 비밀번호",
  "fullName":"성명 (실명)",
  "birthDate":null,
  "gender":null,
  "ageConfirmed":false,
  "consents":[{"documentId":"현재 시행 문서 ID","accepted":true}]
}
```

- 현재 이용약관/개인정보 문서 및 필수 문서 동의를 서버에서 검사한다. 약관 버전/ID가 바뀌면 다시 조회해야 한다.
- 운영자·법적 문서가 미확정되어 현재 기본 상태에서는 **503 신규 가입 준비 중**이다. 기존 계정 로그인은 가능하다. 테스트의 공개 문서는 테스트 DB에만 삽입한다.
- 이메일 인증은 가입 필수가 아니다. 선택 정보가 있는 경우 현재 선택 정보 동의가 필요하다. 만 14세 이상으로 확정되어 ageConfirmed:true가 항상 필요하다. 선택 생년월일이 있다면 한국 날짜 기준 14세 이상인지 서버에서도 확인한다. 법정대리인 관련 API/정보 수집은 없다.
- 가입·프로필 수정은 `fullName`을 회원 표시 이름으로 사용한다. `nickname` 입력은 필요 없으며, 구버전 클라이언트가 보내도 별도 별명으로 사용하지 않는다. 응답의 `nickname` 필드는 호환을 위해 유지하며 성명과 같은 값이다. 성명이 없는 기존 계정은 프로필 저장 시 성명을 입력해야 한다. 기존 계정의 성명 반영은 Flyway V25로 적용하며, 과거 모임 원장은 변경하지 않는다.
- `/api/auth/me` 프로필 수정은 선택 필드의 새 저장/변경에 선택 정보 동의를 검사한다. 동의 철회에 따른 실제 프로필 값 삭제도 지원한다.
- POST `/api/account-data`는 기존 expectedRevision/data 계약을 유지한다. 시행 이용약관이 있으면 수락 이력이 필요하며, reconfirm:true 문서는 현재 버전이 필요하다. 미동의 시 403과 마이페이지 동의 안내. 공개 약관이 없는 개발 상태에서는 기존 기록 경로를 막지 않지만, 신규 가입 및 출시 준비 완료로 판단하지 않는다.
- 기존 `/api/auth/logout`은 서버 세션을 삭제한다. 회원 탈퇴 성공 시 해당 계정의 모든 세션을 삭제하고 다시 로그인할 수 없게 한다. 상세 보관 범위는 [탈퇴 안내](../ACCOUNT-DELETION.md)를 참고한다.

## 관리자 API

모든 `/api/service/admin...` 진입점에서 `access.admin()`으로 서버 권한을 확인한다. `JEONGCHONGMU_ADMIN_USER_IDS` 또는 `admin_user`의 실제 회원만 가능하다.

| 메서드·경로 | 요청/응답 |
| --- | --- |
| GET `/api/service/admin/readiness` | `checks`, `configurationReady`, `manualChecks`, `notice`, `ready:false`. 자동 설정 점검 통과와 실제 운영·전달·실기기 확인을 구분하며 출시 승인으로 처리하지 않음 |
| GET `/api/service/admin/queue?section=&status=&search=&cursor=&limit=30` | articles/documents/tickets/reports/deletions/audit. 상태·100자 이내 검색, 1~100건, `{items,nextCursor,limit}`. 동률 시각을 ID로 구분한 커서 페이지. 목록 조회 감사 이력 |
| GET `/api/service/admin` | 최근 게시글/문서/문의 요약/신고/삭제 요청/버전/감사 목록. 조회 이력 기록 |
| GET `/api/service/admin/operator` | 운영 설정 객체. 비밀키·환경변수 반환 없음 |
| GET `/api/service/admin/configuration/{key}` | operator 또는 moderation의 현재 설정. 미등록 moderation은 `{blockedWords:[]}`. 관리자 권한·허용 키 검사 및 조회 이력 |
| POST `/api/service/admin/articles[/{id}]` | `{type,title,body,category,order,pinned,published}` 생성/수정. 공개 공지 알림은 회원·공지별 중복 방지 |
| POST `/api/service/admin/articles/{id}/delete` | `{}`. 삭제 및 이력 |
| POST `/api/service/admin/legal[/{id}]` | `{type,version,title,body,effectiveAt,required,reconfirm,published}`. ISO 시간대 포함 시행일. 미확정 표식·초안 버전·시행일/운영 현황 누락 시 게시 거절. 게시된 문서는 409, 새 버전 생성 필요 |
| POST `/api/service/admin/configuration/operator` | 운영 객체 전체 저장. name/operatorType/contactEmail/privacyOfficer/retentionDetails/processors/overseasTransfers/thirdParties/optionalProfilePurpose/minimumAge/legalReviewed 등 허용 키·타입 검사. 미확정 상태의 검토 완료 거부. 비밀키 저장소 아님 |
| POST `/api/service/admin/configuration/moderation` | `{blockedWords:["운영자가 정한 표현"]}`. 최대 200개, 각 50자. 새 이름·메모에 적용. 기존 금융 기록 계산을 바꾸지 않음 |
| GET `/api/service/admin/tickets/{id}` | 관리자 문의 상세/첨부 조회와 감사 이력 |
| POST `/api/service/admin/tickets/{id}` | `{body,status}`. received/processing/answered. answered에는 실제 답변이 있어야 함 |
| POST `/api/service/admin/reports/{id}` | `{body,status}`. received/processing/resolved. 결과는 신고자에게만 안내 |
| POST `/api/service/admin/reports/{id}/redact` | `{}`. 신고된 이름/메모 표시 제한. 원장의 금액·지출 분담·입금·참여자 ID는 유지. 저장 head 증가, 감사 이력 |
| POST `/api/service/admin/deletions/{id}` | `{body}`. processing 및 안내 저장. **completed 전환/실제 삭제 API는 제공하지 않음** |
| POST `/api/service/admin/version/{platform}` | `{latest,minimum,storeUrl,message}`. semver 3개 정수, minimum≤latest. minimum을 0.0.0 외 값으로 적용하려면 실제 해당 스토어 HTTPS URL 필요 |

약관 공개에는 실제 운영자/공개 이메일/보호 담당자/보유 기간/연령 설정/시행일 및 법률 검토 표시가 필요하다. 값이 있다고 문서 자체의 법률 적합성이 자동으로 보장되지는 않는다. 최소 버전 설정은 앱에서 업데이트를 안내하며 모든 서버 API를 강제로 차단하는 버전 방화벽은 아니다.

## 오류·예외

| HTTP | 의미 |
| --- | --- |
| 400 | 입력/이미지/현재 비밀번호/필수 동의/형식 오류. 파싱 실패는 제출 값을 반사하지 않는 일반 문구 |
| 401 | 인증 없음·만료·폐기된 세션. 앱 세션 제거 후 로그인 안내 |
| 403 | 관리자/총무/모임 접근 권한 부족, 약관 미동의 저장, 차단된 새 상호작용 |
| 404 | 없거나 본인에게 조회 권한 없는 문의/모임/게시글/대상 |
| 409 | 버전/상태 충돌, 게시된 약관 변경, 운영 정보 미확정 공개, 인계 상태 변경 |
| 413 | 요청 크기 초과 |
| 429 | 접수/신고 또는 인증 요청 제한. 인증 제한에는 Retry-After 포함 |
| 503 | Redis 본인 확인 제한 서비스 장애, 신규 가입 약관 미준비, 기존 SMTP 등 연동 미준비 |

신규 서비스·인증·계정 저장의 예상 업무 오류는 `{message:"사용자 안내"}`. 기타 내부 예외에 SQL·비밀값을 응답하지 않는다. 앱은 로딩/빈 목록/오류/재시도를 구분하며 세션 변경 후 늦게 도착한 결과가 다른 계정에 표시되지 않도록 요청 계정과 화면 수명을 확인한다.

인프라 프로브: GET `/health/live`는 실행 상태, GET `/health/ready`는 DB/Redis 연결 상태를 UP 또는 503 OUT_OF_SERVICE로 반환한다. 오류/주소/비밀값은 포함하지 않으며 출시 적합성 판정을 대신하지 않는다.
