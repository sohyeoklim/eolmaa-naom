# 정책 확정 전 테스트 회원가입

개발 테스트에서는 출시일·정식 정책 시행일을 정하지 않아도 가입할 수 있다. 이용 안내, 데이터 처리 안내, 선택 프로필 안내를 별도 테스트 문서로 제공하며 가입 화면과 문서 상세에 테스트용임을 표시한다. 필수 안내 확인·만 14세 이상 확인·선택 정보 동의와 동의 이력 저장은 그대로 검증한다.

## 로컬 개발

기존 개발용 MySQL·Redis 연결 환경변수를 설정한 터미널에서 실행한다.

```powershell
cd backend
.\gradlew.bat bootRun
```

`bootRun`은 `JEONGCHONGMU_TEST_LEGAL_DOCUMENTS`가 지정되지 않았으면 `true`로 실행한다. 서버를 재시작하고 앱의 가입 화면을 다시 열면 `[테스트용]` 문서가 표시된다. 테스트용 이메일과 가명을 사용한다. 이메일 인증 없이 가입할 수 있으며 메일 수신 기능의 검증에는 별도 SMTP 설정이 필요하다.

정식 정책만으로 가입을 검증하려면 다음과 같이 실행한다.

```powershell
$env:JEONGCHONGMU_TEST_LEGAL_DOCUMENTS='false'
.\gradlew.bat bootRun
```

테스트 모드로 돌아가려면 환경변수를 `true`로 변경하거나 제거하고 서버를 재시작한다. `java -jar`와 기본 Docker 배포에서는 테스트 모드가 기본적으로 꺼져 있다.

## Oracle 등 개발용 배포 서버

테스트 서버의 기존 환경 설정과 JAR를 준비한 뒤 저장소 루트에서 테스트 전용 Compose 파일을 추가한다.

```sh
sudo docker compose --project-name jeongchongmu-prod --env-file .env.production -f deploy/compose.yml -f deploy/compose.test-registration.yml --profile public up -d --build
```

정식 운영으로 전환할 때는 테스트 파일을 빼고 **같은 프로젝트 이름으로** 다시 기동한다.

```sh
sudo docker compose --project-name jeongchongmu-prod --env-file .env.production -f deploy/compose.yml --profile public up -d --build
```

## 문서와 데이터 구분

- 테스트 문서는 `test-only-development-v1` 버전으로 별도 저장한다. 반복 기동해도 중복 생성하지 않는다.
- 테스트 문서는 미게시 상태이며 시행일이 없다. 기존 정식 정책 초안을 수정하거나 검토 완료로 표시하지 않는다.
- 실제 시행 중인 문서가 있으면 해당 문서를 우선한다. 테스트 모드가 꺼지면 DB에 남은 테스트 문서는 가입·문서 조회에 사용하지 않는다.
- 관리자 화면에서 테스트 문서를 정식 문서로 변경·게시할 수 없으며, 출시 준비 점검에서도 정식 게시 문서로 집계하지 않는다.
- 정식 문서를 게시하면 새 문서의 동의를 별도로 받는다. 테스트 확인 이력을 정식 정책 동의로 전환하지 않는다.
- 테스트 계정과 기록은 연결한 DB에 실제 저장되며 자동 삭제되지 않는다. 정식 운영에는 별도 DB를 사용하거나 테스트 데이터 정리 계획을 세운다.

`GET /api/service/legal`에서 `registrationReady: true`, 테스트 문서의 `testDocument: true`, `published: false`를 확인할 수 있다. 정책 전환 후 기존 회원의 재동의를 요구하려면 새 이용약관을 게시할 때 관리자 화면의 **개정 재동의 요청**을 켠다.
