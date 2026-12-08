# 기획 변경 후 폐기 기능·테이블 정리

정리일: 2026-12-04. 실제 서비스 코드의 호출·조회·저장 경로를 기준으로 정리했다. 운영 DB에는 아직 적용하지 않았다.

## 제거한 코드

- 현재 저장 경로에서 사용하지 않는 초기 JPA 엔티티 12개: User, Friend, FriendGroup, FriendGroupMember, Event, EventMember, EventParticipant, Expense, ExpenseItem, ExpenseShare, Transfer, SettlementSnapshot. `spring-boot-starter-data-jpa`와 JPA 전용 설정도 제거했다. 현재 회원·원장 저장은 JDBC를 사용한다.
- 화면에서 폐기된 차수 생성·활성화·추가·삭제 및 새 구간 항목 생성 함수. 저장된 차수 조회·지출 연결 검증·멤버 합류 호환은 유지한다. 과거 구간별 부담액과 중간정산 계산 테스트는 저장 형식의 고정 데이터로 검증한다.
- 사용하지 않는 참여자 ID 보조 함수와 관련 import. 현재 새 지출은 모임 전체 멤버를 기본 부담자로 선택한다.
- 실제 탈퇴 처리에서 읽지 않는 운영 설정 `deletionMode`, `deletionPolicyReviewed`, `deletionPolicyVersion`. 관리자 저장 허용 목록과 편집 데이터에서 제거하고 V29가 기존 operator 설정의 해당 키만 정리한다. 탈퇴 절차·법률 검토·보유 및 파기 설정은 유지한다.

기존에 제거한 차수 UI, 수동 백업·복원 API, 정산 내역 보내기 기능은 다시 추가하지 않는다. 모임 합류 링크와 정산 텍스트 복사는 유지한다.

## V29의 테이블 정리

`backend/src/main/java/kr/jeongchongmu/global/config/migration/V29__remove_unused_legacy_tables.java`를 추가했다. 기존 SQL 경로와 이 Java 패키지를 모두 Flyway 검색 경로로 등록했다. V1~V28 파일은 이번 정리에서 변경하지 않았다.

| 대상 | 현재 상태 | V29 처리 |
| --- | --- | --- |
| `expense_share`, `expense_item`, `expense`, `transfer`, `settlement_snapshot` | 초기 정규화 지출·정산 저장 경로 미사용 | 비어 있고 외래키 참조가 없을 때 삭제 |
| `event_member`, `event_participant`, `event` | 초기 정규화 모임 저장 경로 미사용 | 동일 |
| `friend_group_member`, `friend_group`, `friend` | 초기 정규화 친구 저장 경로 미사용 | 동일 |
| `account_backup`, `account_backup_head`, `backup_history` | 폐기된 수동·개발용 백업 저장소 | 동일 |

자식 테이블부터 검사한다. 행이 하나라도 있거나 다른 테이블의 외래키가 남아 있으면 보존하고 테이블명과 보존 사유만 기록한다. 외래키 검사를 끄거나 과거 기록을 지우지 않는다. 현재 계정 JSON 원장의 모임·친구 및 회원 친구 연결을 보관하는 테이블은 삭제 대상이 아니다.

V29는 데이터가 남은 `account_backup`·`account_backup_head`를 보존했으므로 두 테이블이 남을 수 있었다. V29 적용이 끝난 뒤 행이 비워져도 다시 자동 실행되지 않는다.

마이그레이션 적용이 완료되면 자동으로 재실행하지 않는다. 보존된 테이블의 향후 폐기는 실제 기록과 보존 의무를 확인한 뒤 별도 변경으로 처리한다. V29는 보유 기간이나 과거 기록의 파기 정책을 결정하지 않는다.

## V31의 회원별 구형 백업 완전 제거

두 테이블이 남아 있다는 사용자 확인에 따라 `V31__remove_retired_account_backups.sql`을 추가했다. V29 파일은 수정하지 않는다. V31은 `account_backup`과 `account_backup_head`를 **남아 있는 구형 수동 백업 행과 함께 삭제**한다. 한쪽만 남았거나 이미 둘 다 없는 DB에서도 적용할 수 있다. 현재 원장의 `account_data`·`account_data_head`와 공유 모임은 변경하거나 구형 백업으로 복원하지 않는다. 다른 초기 정규화 테이블과 `backup_history`는 기존 V29 조건을 유지한다.

회원 탈퇴의 구형 백업 정리 호출과 저장소의 선택적 테이블 조회·삭제 코드도 제거했다. 서버 코드와 V31을 같은 배포에 적용한다. 업데이트한 서버가 DB에 연결되어 시작할 때 Flyway가 V31을 적용해야 실제 테이블이 삭제된다. Flyway 이력을 지우거나 이미 적용한 V29를 수정해 재실행하지 않는다.

V31이 적용됐는데도 테이블이 보인다면 접속한 스키마와 애플리케이션의 DB 대상이 같은지, `flyway_schema_history`의 성공한 버전이 31인지 확인하고 DB 도구의 테이블 목록을 새로고침한다. 이번 작업 환경에는 대상 DB 접속 설정이 없어 사용자가 보고 있는 DB의 적용 상태를 직접 확인하지 않았다.

V31 검증: `clean test bootJar` 성공. 전체 156개 중 **107개 통과, 49개 생략, 실패 0개**. 외부 MySQL·Redis 통합 테스트는 접속 설정 부재로 실행하지 않았다. H2 MySQL 모드의 실제 Flyway 실행으로 두 테이블 없음·빈 테이블·데이터 있음·헤드만 남음·백업만 남음 5개 경우를 확인했고, 기존 원장의 모든 버전·현재 버전 번호·공유 원장을 비교해 보존을 확인했다. 회원 탈퇴 회귀 테스트도 V31 적용 후 스키마에서 통과했다. [V31 검증 기록](release/retired-account-backup-validation.json)을 참고한다.

## 검증 결과

- 프론트: `npm test` **213개 통과**, `npx tsc --noEmit` 통과. 웹·Android·iOS Expo 번들 생성 성공 (`frontend/dist/legacy-cleanup`).
- 백엔드: `clean test bootJar` 성공. **148개 중 99개 통과, 49개 생략, 실패 0개**. 생략된 항목은 전용 MySQL·Redis가 필요한 통합 테스트다.
- 서버 배포 JAR에 V29 클래스가 포함되고, 삭제한 엔티티 클래스와 JPA·Hibernate 라이브러리가 없는 것을 확인했다.
- H2 MySQL 모드에서 실제 Flyway 검색·V29 적용·재실행 방지, 빈 테이블 삭제 순서, 데이터 및 외래키가 남은 테이블 보존, 운영 설정의 폐기 키만 제거하는 동작을 검증했다.
- 실제 회원 탈퇴 회귀 테스트에서 구형 백업 테이블이 없는 경우와 데이터가 남아 있는 경우를 모두 확인했다. 탈퇴 회원의 구형 백업만 삭제하고 다른 회원의 백업은 유지한다. 관리자 API가 폐기 설정을 다시 받지 않는 것도 검증했다. 과거 모임·차수·분담액·송금 계산과 기존 원장 보존을 확인했다.

실제 MySQL에서의 V29 적용, 운영 배포와 브라우저·실기기 검증은 이번 작업에서 수행하지 않았다. 현재 환경에는 전용 MySQL·Redis 설정이 없고 Docker 엔진을 사용할 수 없다. 테스트 결과 원본은 `backend/build/test-results/test`, 기계 판독 요약은 [검증 기록](release/legacy-cleanup-validation.json)에 있다.
