# 정식 가입 문서 게시

현재 게시 버전은 **2026-12-08.2**, 시행일은 운영자가 지정한 **2026-12-08**이다. 운영자는 보관·자동 파기 제안을 승인했고 외부 백업의 30일 삭제 수명주기 활성화를 확인했다.

## 배포와 가입

1. 저장소 루트에서 변경을 dev에 커밋·푸시한다.
2. GitHub Actions의 **Deploy API**를 dev로 실행한다. V36(과거 초안), V37(파기·접속 기록 스키마), V38(승인된 정식 문서 게시), V39(서비스명 변경)이 순서대로 적용된다.
3. **Deploy Web**를 dev로 실행한다. 약관 보기와 동의 체크가 분리된 새 가입 화면을 배포한다.
4. 공개 API `GET /api/service/legal`의 `registrationReady=true`와 두 문서의 `version=2026-12-08.2`, `published=true`, 실제 본문을 확인한다.

이 배포는 별도의 관리자 문서 게시 작업 없이 정식 신규 가입을 활성화한다. 약관을 끝까지 읽거나 스크롤한 이력을 요구하지 않는다. 체크는 기본 해제이며, 만 14세 확인 및 필수 문서 동의가 있어야 가입한다. 필수 전체 동의는 선택 항목을 포함하지 않는다. 이전 테스트 동의는 새 정식 동의로 변환하지 않는다. 선택 생년월일·성별 문서는 미게시 상태를 유지한다.

V38은 운영자의 정책 적용·게시 승인을 `publicationApproved=true`로 기록한다. 전문 법률 검토를 수행한 것으로 표시하지 않으며 `legalReviewed=false`를 유지한다. 관리자의 향후 새 문서 게시에는 게시 승인 또는 기존 검토 설정과 완성된 운영 정보가 필요하다.

## 문서와 불변 이력

- [이용약관](TERMS.md), [개인정보 처리방침](PRIVACY.md): 현재 게시 원문.
- `backend/src/main/resources/legal/publication-2026-12-08.1.json`: V38 최초 게시 이력의 체크섬 대상인 원문·운영 항목. V39는 이 리소스를 수정하지 않는다.
- `registration-2026-12-08.json`: V36의 미게시 초안 리소스. 수정하지 않는다.
- `archive/`: 과거 문서와 2026-12-08 초안 보존.

이미 게시된 본문·동의 이력과 적용된 마이그레이션을 덮어쓰지 않는다. 다음 변경에는 새 문서 버전과 새 마이그레이션 또는 관리자 새 버전 게시를 사용한다.

## 외부 처리 사실

Oracle 도쿄 서버·백업, Gmail 인증메일, Expo → Google FCM / Apple APNs를 반영했다. 처리 지역·문의 창구·외부 제공자 보관 조건은 각 공식 공개 정책을 안내하며 특정 국가 고정·즉시 삭제를 보장하는 표현을 사용하지 않는다. 실제 Oracle 주문서의 계약 법인, Gmail 계정에 적용되는 약관, 제공자의 하위 처리자·처리 국가 변경은 운영자가 계속 확인한다. 공개 정책 안내가 개별 계약 검증이나 법률 검토를 대체하는 것은 아니다.

공식 자료: [Oracle](https://www.oracle.com/legal/privacy/services-privacy-policy/), [Google](https://policies.google.com/privacy?hl=ko), [Expo](https://expo.dev/privacy), [Expo 알림 보관](https://docs.expo.dev/push-notifications/faq/), [FCM](https://firebase.google.com/support/privacy), [Apple](https://www.apple.com/legal/privacy/).

보관·파기 작업과 백업 복구 전 확인은 [RETENTION.md](RETENTION.md)를 따른다. 정식 회원가입 게시와 실제 SMTP 수신·실기기 푸시·백업 복원 검증은 별개다.

## 얼마 나옴으로 서비스명 변경

V39는 배포 당시 시행 중인 게시 문서를 복사하여 한국어 서비스명만 얼마 나옴으로 바꾼 2026-12-08.2 버전을 추가한다. 이전 게시 문서와 실제 동의 이력은 수정하지 않는다. 명칭만 바뀌므로 reconfirm=false로 게시하고 기존 약관 동의를 계속 인정한다. 운영자명·문의 이메일·보유 정책 등 다른 내용은 그대로 유지한다. 새 문서의 효력 시각은 실제 배포 시각이다. docs/legal/archive에는 V38 원문을 보존했다.
