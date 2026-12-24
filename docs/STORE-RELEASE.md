# 얼마 나옴? 스토어 출시 준비

확인일: 2026-12-14~15, 20~21, Asia/Seoul. 로컬 점검·공개 HTTP 조회·실제 계정 연결 결과를 구분한다. 패키지 전환 결과는 [앱 식별자 전환 기록](release/package-migration-2026-12-14.json), 이전 패키지의 실행 결과는 [기존 검증 기록](release/store-readiness-2026-12-14.json), 스토어에 붙여 넣을 문구는 [한국어 등록정보 초안](release/store-listing-ko.md)에 기록한다.

## 2026-12-21 iOS 1.0.1 업데이트 빌드

사용자가 최신 수정사항을 포함한 iOS `1.0.1` 빌드와 App Store Connect 업로드를 요청했다. 심사 제출은 사용자가 직접 진행한다. 원격 `dev`와 일치하는 `41b2f5f`를 기준으로 정산 시작·멤버별 내역·입금 확인·복사 개선 및 지출 확인창 수정이 포함된다. 기존 앱 `6847094186`, Bundle ID `com.eolmaa.app`, iPhone 전용 설정과 배포 서명을 유지했다. `frontend/app.json`의 표시 버전을 `1.0.1`로 변경했고 EAS가 iOS buildNumber를 `4 → 5`로 증가시켰다. Android versionCode `4`는 유지했다.

[EAS 빌드 `c2d9aab2-8136-4078-843e-6feba6ec94f5`](https://expo.dev/accounts/jeongchongmu/projects/jeong-chongmu/builds/c2d9aab2-8136-4078-843e-6feba6ec94f5)는 `FINISHED`다. IPA는 `frontend/dist/ios-1.0.1-2026-12-21/app-release.ipa`다. Apple 공식 Build Uploads API로 파일 전송·체크섬 커밋을 오류·경고 없이 완료했다. Apple 후처리도 오류·경고 없이 `COMPLETE`이며, 빌드 `1.0.1 (5)`는 `VALID`, `APP_STORE_ELIGIBLE`로 확인했다. [업로드 기록](release/ios-update-1.0.1-2026-12-21.json)에 결과를 남겼다. 기존 `1.0.0`의 Apple API 상태는 `READY_FOR_SALE`이었다. 새 App Store 버전 생성·빌드 연결·심사 제출·공개 출시는 실행하지 않았다.

프론트 테스트 424개, TypeScript, 로컬 출시 설정 검사를 통과했다. 샌드박스에서 실패한 Bash·심볼릭 링크 기반 배포 테스트는 제한 밖에서 전체 재실행해 통과했다. EAS의 Expo Doctor는 20개 중 19개를 통과했고, Expo·Notifications·Router의 새 패치 버전 3건을 안내했다. 이번 빌드는 기존 검증된 의존성 잠금 파일을 유지한다. IPA의 버전·기기·권한·프로비저닝·배포 서명과 실행 파일 해시 등 27개 검사를 통과했다. [IPA 검사 기록](release/ios-update-1.0.1-verification-2026-12-21.json)에 검증 범위와 한계를 기록한다. 실기기 기능 QA와 전체 macOS codesign 검증은 포함하지 않았다.

심사 제출 시 App Store Connect에서 iOS 새 버전 `1.0.1`을 생성하고 빌드 `5`를 선택한다. [한국어 업데이트 문구](release/ios-update-1.0.1-notes-ko.md)를 사용할 수 있다.

## 2026-12-20 Android 비공개 테스트 업데이트 빌드

사용자가 기존 Expo EAS에 현재 코드를 업로드해 AAB를 빌드하도록 승인했다. 로컬 `dev`를 원격과 같은 `41b2f5f`로 fast-forward한 뒤 production 빌드를 완료했다. 최근 정산 시작·멤버별 내역·입금 확인·복사 개선과 지출의 분할 방식 전환·뒤로가기·삭제 확인창 수정이 포함된다.

[EAS 빌드 `e572b820-e6ba-4a9a-b717-102b48e7ff5f`](https://expo.dev/accounts/jeongchongmu/projects/jeong-chongmu/builds/e572b820-e6ba-4a9a-b717-102b48e7ff5f)는 `FINISHED`다. package `com.eolmaa.app`과 표시 버전 `1.0.0`을 유지하고 Android versionCode는 `3 → 4`로 증가했다. 증가한 값을 `frontend/app.json`에 보존했다. 기존 EAS 서명 자격 증명을 고정해 사용했다.

업로드할 파일은 [새 AAB](../frontend/dist/closed-test-2026-12-20/app-release.aab), 출시 노트는 [한국어 변경 사항](../frontend/dist/closed-test-2026-12-20/play-release-notes-ko.txt)이다. 파일은 로컬 산출물이며 Git에서 제외한다. 빌드 정보·SHA-256·검증 결과는 [업데이트 빌드 기록](release/closed-testing-2026-12-20.json)에 보관한다.

프론트 테스트 424개, TypeScript와 로컬 출시 설정 검사를 통과했다. Windows 샌드박스의 Bash·심볼릭 링크 권한 때문에 실패했던 배포 스크립트 테스트는 제한 밖에서 전체 재실행해 424개 모두 통과했다. 완성된 AAB의 bundletool 유효성, JAR 서명과 기존 인증서 일치, package·versionCode·target SDK 36·앱 이름·Firebase 앱 ID, 차단 권한 부재와 비디버그·평문 HTTP 비허용을 확인했다. 번들의 16KB 패키징 선언과 64비트 네이티브 라이브러리 52개의 ELF 정렬도 통과했다.

Play Console 업로드·트랙 생성·출시는 실행하지 않았다. 기존 비공개 테스트 트랙의 `트랙 관리 → 새 버전 만들기`에서 새 AAB를 사용할 수 있다. 실제 기기 실행·푸시 수신·생성 APK 패키징 검증은 이번 빌드 확인에 포함하지 않았다.

## 2026-12-15 iPhone 대상으로 전환

아이폰용 IPA는 `frontend/dist/ios-iphone-only/app-release.ipa`이며 검증 결과는 [아이폰용 IPA 검사](release/ios-iphone-only-verification-2026-12-15.json)에 기록했다. Apple 공식 API 업로드 `31596c50-c8ca-456f-95bc-80455cf61c6c`의 파일 전송·MD5 커밋은 오류·경고 없이 완료됐다. Apple 처리가 완료돼 `VALID` 판정을 받았고 기존 `내부테스트` 그룹에 자동 연결돼 `IN_BETA_TESTING` 상태다. 사용자가 App Store 버전을 `1.0.0`으로 저장하고 빌드 `4`를 선택했으며 API에서도 실제 연결을 확인했다. 당시 API 심사 상태는 `PREPARE_FOR_SUBMISSION`이었으며, 이후 사용자가 스크린샷·등록정보 입력 및 심사 제출 완료를 알렸다. 제출 이후 Apple 심사 상태는 다시 조회하지 않았다. 실제 기기 전체 기능 QA 완료 여부는 별도다.

사용자가 iPad 전용 지원을 제외하고 아이폰용으로 출시하도록 요청했다. `frontend/app.json`의 `ios.supportsTablet`을 false로 변경했고, 기존 Bundle ID `com.eolmaa.app`과 App Store Connect 앱 `6847094186`을 유지한다. 새 production 빌드 `56b6a456-c2df-42cf-9ac0-d92817b8a920` (1.0.0 / 4)가 완료됐고 실제 IPA에서 `UIDeviceFamily=[1]` 및 서명·권한 검사를 통과했다. 이전 범용 빌드 `1.0.0 (3)`은 이력으로 보존하고 실제 제출에는 새 아이폰용 빌드를 선택한다. 결과는 [아이폰용 전환 기록](release/ios-iphone-only-2026-12-15.json)에 남긴다.

이 설정은 iPad 전용 화면 지원을 제외하는 것이며 iPad의 iPhone 호환 모드 실행까지 차단하지는 않는다. [Apple 호환 기기 안내](https://developer.apple.com/help/app-review/before-submitting-for-review/test-compatible-devices)

## 확정한 앱 정보

| 항목 | 값 |
| --- | --- |
| 설치 이름·스토어 이름 | 얼마 나옴? |
| Bundle ID / Android package | `com.eolmaa.app` |
| 첫 버전 | `1.0.0` |
| Expo 소유자 | `jeongchongmu` |
| EAS 프로젝트 | `f105fe99-3375-43c7-91ac-c3e5a12a0f35` |
| EAS 대시보드 | https://expo.dev/accounts/jeongchongmu/projects/jeong-chongmu |
| 운영 API | https://api.eolmaa.com |
| Google 개발자 계정 | 개인 계정, 생성일·프로덕션 접근 상태는 미확인 |

기존 화면·법적 문서에 쓰인 서비스명 ‘얼마 나옴’은 설치 이름의 물음표 추가 때문에 일괄 수정하지 않는다. Java 패키지·기존 API와 Expo 프로젝트의 소유자·slug·projectId 및 기존 딥링크 scheme은 유지한다.

## 2026-12-14 앱 식별자 전환

사용자가 비공개 테스트 업체와 재진행을 협의한 뒤 패키지 변경을 요청했다. Android package와 iOS Bundle ID를 `com.jeongchongmu.app`에서 `com.eolmaa.app`으로 변경했다. Google Play에는 새 앱으로 등록해야 하며 기존 앱의 비공개 테스트 참여·기간을 승계하지 않는다. 신규 패키지의 Play 등록 가능 여부는 아직 확인하지 않았다.

`release/store-readiness-2026-12-14.json`과 아래의 이전 패키지 준비 기록은 **이전 패키지에 대한 이력**이다. `frontend/dist/store-readiness/app-release.aab`는 이전 패키지 산출물이므로 새 앱에 제출하지 않는다. 새 패키지의 AAB는 `frontend/dist/package-migration/app-release.aab`다. iOS도 새 Bundle ID에 맞는 Apple 등록·서명이 필요하다.

기존 Firebase 프로젝트 `eolmaa-f8ed0`에 `com.eolmaa.app` Android 앱을 추가했다. 새 앱 ID는 `1:805076135519:android:6506cb9b97f1b865c275ea`다. 다운로드한 클라이언트 JSON의 프로젝트·패키지를 검사해 로컬 `frontend/google-services.json`과 EAS production·preview의 기존 `GOOGLE_SERVICES_JSON` 파일 환경변수를 갱신했다. 이전 로컬 클라이언트 파일은 Git에서 제외한 `frontend/.secrets/google-services-jeongchongmu.json`에 보존했다. 기존 Firebase 앱과 서버 발송 키는 삭제하거나 변경하지 않았다.

전환 후 로컬 테스트 411개, TypeScript, `npm run store:check`와 Expo 네이티브 설정 introspection을 통과했다. introspection에서 Android Manifest package가 `com.eolmaa.app`이고 iOS 표시 이름이 ‘얼마 나옴?’임을 확인했다. EAS 자격 증명 설정은 자동 승인 검토에서 한 차례 중단됐으나, 사용자가 새 Android 서명 키 생성·연결과 기존 FCM 키 연결 및 AAB 빌드를 명시적으로 승인해 진행했다.

새 패키지 전용 `Eolmaa Android production` JKS를 EAS에 생성했고 기본 빌드 자격 증명으로 지정했다. 인증서 SHA-256은 `B3:B2:7E:ED:CF:3A:BD:D0:C4:E1:16:01:56:2E:08:A2:C7:E6:E5:2D:D3:A1:C4:9C:63:DD:03:DB:E0:1B:DB:C7`다. 기존 `expo-push-fcm@eolmaa-f8ed0.iam.gserviceaccount.com`을 `com.eolmaa.app`의 FCM v1 자격 증명으로 연결했다. 새 FCM 키·권한은 생성하지 않았으며 Play 제출 계정도 지정하지 않았다.

새 Android production 빌드 `cf3eed11-ef72-4fe4-b856-d0a7017812c8`는 완료됐다. versionCode는 `2 → 3`으로 증가했고 `app.json`에 보존했다. [빌드 상태](https://expo.dev/accounts/jeongchongmu/projects/jeong-chongmu/builds/cf3eed11-ef72-4fe4-b856-d0a7017812c8). 산출물은 `frontend/dist/package-migration/app-release.aab`이며 SHA-256은 `6c64c185a011dbaa14f49f5973ee204f1fa1280ee6093520633f9e7e2f4ad99e`다.

새 AAB에서 bundletool 유효성·JAR 서명과 EAS 인증서 일치, package `com.eolmaa.app`, versionCode `3`, target SDK `36`, 설치 이름 ‘얼마 나옴?’, 새 Firebase 앱 ID를 확인했다. 차단한 카메라·마이크·광범위 미디어·외부 저장소·오버레이 권한은 없으며 디버그·평문 HTTP 허용 설정도 없다. 64비트 native library 52개가 모두 16KB ELF 정렬을 만족하고 번들 설정은 `PAGE_ALIGNMENT_16K`다. Play 앱 생성·제출, 실제 새 앱의 푸시 수신·기기 실행, 생성 APK 검사 및 최종 native AAR 라이선스 검토는 아직 미완료다.

## 2026-12-14 Apple 앱 등록

사용자가 Apple Developer Program 결제를 완료했다고 알려 준 뒤 로그인된 Apple 계정에서 App Store Connect 접근을 확인했다. Apple 개발팀 `HA82PV8A28`에 description `Eolmaa`, Explicit Bundle ID `com.eolmaa.app`을 등록하고 Push Notifications 기능을 선택했다. 푸시 기능 선택은 APNs 발송 키 생성과 별개다.

App Store Connect에 iOS 앱 ‘얼마 나옴?’을 생성했다. 기본 언어는 한국어, SKU는 `eolmaa-ios`, Apple ID는 `6847094186`이다. [등록한 앱](https://appstoreconnect.apple.com/apps/6847094186/distribution/ios/version/inflight)의 상태는 ‘제출 준비 중’이다. `frontend/eas.json`의 `submit.production.ios.ascAppId`도 이 앱으로 지정했다. App Store가 생성한 초기 버전 `1.0`은 실제 `1.0.0` 빌드를 선택하기 전에 맞춘다. 자격 증명·비밀번호·비공개 키는 이 설정에 기록하지 않는다.

EAS iOS production 자격 증명 설정은 최초 자동 승인 검토에서 중단됐으나, 이후 사용자가 인증서·프로비저닝·APNs·업로드 API 키 설정, IPA 빌드와 TestFlight 업로드를 명시적으로 승인했다. 2026-12-15 배포 인증서·App Store 프로파일·APNs 키의 EAS 연결을 완료했다. 브라우저 단계는 사용자가 직접 수행한다. 사용자가 발급한 업로드 API 키 `48V3DLCL26`로 Apple API 인증과 대상 앱 읽기를 검증했고 `eas.json`에 제출 설정을 연결했다. 장시간 대기한 Expo 제출 작업을 취소하고 Apple 공식 Build Uploads API로 IPA 전송·파일 검증을 완료했다. Apple 처리 결과는 `VALID`, 내부 테스트 상태는 `IN_BETA_TESTING`이다. 앱 심사 제출·공개 출시는 실행하지 않았다. 자세한 상태는 [iOS 등록 기록](release/ios-registration-2026-12-14.json)에 남긴다.

## 이전 패키지에서 확인·준비한 것

- EAS 프로젝트를 본인 소유 계정에 생성·연결했다. 스토어 개발자 계정 연결·서명 완료와는 별개다.
- Firebase 무료 Spark 프로젝트 `eolmaa-f8ed0`과 package `com.jeongchongmu.app`의 Android 앱을 생성했다. Google Analytics·선택 AI 기능·Google 개발자 프로그램 가입은 끄고 생성했다. 클라이언트 JSON을 검증해 로컬에 연결하고 EAS production·preview의 `GOOGLE_SERVICES_JSON` 비밀 파일 환경변수로 등록했다. 사용자 승인 후 FCM 전용 발송 계정 키를 만들어 EAS Android FCM v1 자격 증명에 지정했다.
- `production`은 store 배포, Android AAB, 자동 빌드 번호 증가, 운영 HTTPS API를 사용한다. 사용자 테스트용 전역 의견 버튼은 production에서 숨긴다. preview 설정은 유지한다.
- 앱 아이콘은 `frontend/assets/store-icon.png`(1024×1024 RGB PNG), Play 등록용 아이콘은 `frontend/assets/google-play-icon.png`(512×512 RGBA PNG, 전 픽셀 불투명)로 준비했다. Play 피처 그래픽은 `frontend/assets/google-play-feature-graphic.png`(1024×500 RGB PNG)다. 기존 마스코트와 웹 favicon 원본은 유지한다. [Google 규격](https://support.google.com/googleplay/android-developer/answer/9866151?hl=ko)
- iOS는 OS의 HTTPS·SecureStore를 사용하는 현재 구현에 맞춰 `ios.config.usesNonExemptEncryption=false`를 설정했다. 암호화 기능을 추가하면 다시 판단한다. [Expo SecureStore 안내](https://docs.expo.dev/versions/latest/sdk/securestore/#exempting-encryption-prompt)
- Expo Doctor가 지적한 같은 SDK 내 패키지 버전을 정리하고 라이선스 고지를 다시 생성했다. 최종 IPA/AAB에 포함되는 Pods/AAR의 고지는 별도 확인한다.
- 출시 pre-install 검사에 아이콘 크기·알파 채널·PNG 투명도 검사를 추가했다. `npm run store:check`는 EAS 연결과 Android Firebase 파일 등 추가 로컬 준비 상태도 검사한다.
- 공개 고객지원 `/public/support`를 추가했고 계정 삭제 페이지의 백업 보관·파기 안내와 문의 경로를 보완했다. 사용자가 2026-12-15 로컬 DB 백업 후 API 컨테이너만 새 이미지로 교체하고 정상 기동·기본 JAR 동기화·배포 기록 저장을 완료했다. 공개 지원·개인정보·계정 삭제 페이지와 readiness의 HTTP 200을 직접 확인했다. [배포 기록](release/support-deployment-2026-12-15.json)

## 공개 서버의 현재 상태

다음 경로는 읽기 전용 HTTP 조회에서 모두 200을 반환했다.

| 주소 | 확인한 내용 |
| --- | --- |
| https://api.eolmaa.com/health/ready | `status: UP` |
| https://api.eolmaa.com/public/privacy | 정식 게시된 `2026-12-08.2`, 저장소 문서와 본문 일치 |
| https://api.eolmaa.com/public/terms | 정식 게시된 `2026-12-08.2`, 저장소 문서와 본문 일치 |
| https://api.eolmaa.com/public/delete-account | 앱 밖 본인 확인·총무 인계·계정 삭제 UI 제공 |
| https://api.eolmaa.com/api/service/legal | `registrationReady: true`, `minimumAge: 14` |
| https://eolmaa.com | 공개 웹 HTML 응답 |

HTTP 200은 로그인·삭제 요청 성공, SMTP 전달, 백업 작업의 현재 실행 상태나 실기기 검증을 뜻하지 않는다. 운영 DB 변경·실제 계정 삭제·실제 메일 및 푸시 발송은 이번 확인에 포함하지 않았다.

고객지원 URL은 **https://api.eolmaa.com/public/support**다. 2026-12-15 배포 후 HTTP 200과 연락처·삭제 링크를 확인했다. 공개 개인정보처리방침과 계정 삭제 URL은 위 주소를 사용한다.

## 남은 작업과 완료 기준

| 우선순위 | 작업 | 완료 기준 |
| --- | --- | --- |
| 새 패키지 연결 완료 | Android Firebase 클라이언트 연결 | `com.eolmaa.app` Firebase Android 앱 등록, 로컬 파일·EAS production/preview 파일 환경변수 갱신 완료 |
| 새 패키지 연결 완료, 실수신 대기 | FCM v1 서버 인증 | 기존 `expo-push-fcm` 키를 `com.eolmaa.app`의 EAS FCM v1 자격 증명으로 연결했다. 실제 기기 수신은 미검증이다. |
| EAS 연결 완료, 실수신 대기 | Apple 개발팀·서명 | 팀 `HA82PV8A28`의 배포 인증서·App Store 프로파일 검증·EAS 연결 완료. APNs 키 `92J3AGDZ8K` 연결 완료, 실기기 푸시 수신 미검증 |
| 제출 전 | Play 앱 등록 | 새 package 사용 가능 여부를 확인하고 앱 생성·Play App Signing·스토어 설정 완료. 약관·수출 규정 선언은 계정 소유자 확인 필요 |
| 완료 | App Store Connect 앱 등록 | `com.eolmaa.app`, ‘얼마 나옴?’, Apple ID `6847094186`, 한국어·SKU `eolmaa-ios` 등록 완료 |
| Android·iOS 생성 완료 | 서명된 실제 빌드 | `com.eolmaa.app` Android AAB 1.0.0 (3), 아이폰용 iOS IPA 1.0.0 (4) 생성·정적 검증 완료 |
| Android·iOS 정적 검사 완료 | 최종 네이티브 검사 | 새 AAB의 SDK·권한·16KB ELF·번들 정렬·서명 및 IPA의 SDK·권한·서명·Privacy Manifest 포함을 확인했다. 생성 APK·실기기 실행·최종 네이티브 라이선스와 개인정보 선언 검토는 별도다. |
| 제출 전 | 기기 QA | Android Play 테스트·iOS TestFlight에서 아래 체크리스트 실행 |
| 완료 | 공개 고객지원 배포 | 2026-12-15 API 배포 및 공개 URL HTTP 200 확인, 사용자 배포 마무리 완료 |
| 제출 전 | 실제 전달·운영 확인 | 인증메일·비밀번호 재설정 메일·푸시 수신, 백업·보관·파기·복구 절차 확인 |
| 제출 전 | 등록정보 | 설명·스크린샷·그래픽·연락처·등급·공개 국가·광고 여부·개인정보 양식·심사 계정 입력 |
| Google 공개 전 | 개인 계정 테스트 | 대상 계정이면 최소 12명이 연속 14일 비공개 테스트 참여, 실제 피드백 기록 후 프로덕션 액세스 신청 |

Android production 빌드 `fea032dc-45bd-41b2-9dab-754c4ba4de40`는 완료됐다. 원격 Android keystore 생성과 versionCode `1 → 2` 증가를 확인했다. [빌드 상태](https://expo.dev/accounts/jeongchongmu/projects/jeong-chongmu/builds/fea032dc-45bd-41b2-9dab-754c4ba4de40). 로컬 파일은 `frontend/dist/store-readiness/app-release.aab`이며 Google bundletool 검증, JAR 서명·EAS 인증서 일치, target SDK 36, 설치 이름 ‘얼마 나옴?’, 카메라·마이크·광범위 미디어·외부 저장소·오버레이 권한 부재를 확인했다. 64비트 native library 52개가 모두 16KB ELF 정렬을 만족하고 번들 설정도 `PAGE_ALIGNMENT_16K`다. 실제 생성 APK의 설치·실행 및 16KB 기기 QA는 별도다. 최종 산출물 해시와 세부 검사는 검증 JSON에 기록했다. 스토어 제출은 실행하지 않았다.

## Apple 서명 준비 상태

Expo 제출 `1fef6c1f-297e-44d1-bec3-b09e22ef8ae0`은 장시간 `IN_QUEUE` 상태여서 취소 확인 후 같은 검증된 IPA를 Apple 공식 Build Uploads API로 직접 전송했다. Apple upload ID는 `683c03c4-47c2-4c59-8fc3-8e95b464910e`이며 파일 분할 전송 5개·MD5 커밋 검증이 완료됐다. 파일·업로드 상태는 오류·경고 없이 `COMPLETE`, 빌드 처리 결과는 `VALID`다. 사용자가 생성한 `내부테스트` 그룹에 `1.0.0 (3)`이 자동 연결됐고 API에서 `IN_BETA_TESTING`을 확인했다. 비면제 암호화 여부는 false로 인식돼 추가 수출규정 입력 보류가 없다. 사용자의 TestFlight 초대 수락·실제 기기 설치와 기능 QA는 남아 있다.

첫 iOS 빌드 `fc383b8d-b95d-4214-8ee7-2770f3ba1833` (1.0.0 / 2)는 macOS 키체인의 `PKCS12_MAC_VERIFICATION_FAILED`로 중단됐다. 같은 인증서·서명 키를 SHA1 MAC·3DES PKCS12 호환 형식으로 다시 내보내 EAS에 연결했고, 재빌드 `6b90a23c-a7d6-40cb-83b2-65ae74148332` (1.0.0 / 3)는 완료됐다. 새 Apple 인증서나 프로파일을 추가로 발급하지 않았다.

완료된 IPA는 `frontend/dist/ios-release/app-release.ipa`다. 표시 이름 ‘얼마 나옴?’, Bundle ID `com.eolmaa.app`, 버전 `1.0.0`, buildNumber `3`, 실제 기기용 arm64, Xcode 27.1·iOS 27.1 SDK, 최소 iOS 16.4를 확인했다. 카메라·마이크 사용 문구가 없고 비면제 암호화 선언은 false다. 프로파일·실행 파일의 CMS 서명, 배포 인증서 일치, 실행 파일 코드 페이지 386개와 Info.plist·리소스 봉투·권한 해시, production APNs·디버그 비활성을 검증했다. Privacy Manifest 13개가 포함됐다. 전체 macOS codesign 검사·기기 실행·네이티브 라이선스와 개인정보 선언의 최종 검토는 별도다. 세부 검증은 [IPA 검증 기록](release/ios-ipa-verification-2026-12-15.json)에 기록했다. Apple 공식 API로 IPA 전송을 완료했으며 앱 심사 제출·공개 출시는 실행하지 않았다.

Apple 배포 인증서 `WMB54TPXLC`를 발급했고 유효기간은 `2027-12-14T11:26:12Z`까지다. 로컬 비공개 키와 일치를 확인하고 EAS용 암호화 p12를 검증했다. App Store 프로파일 `e7baae64-a835-4950-8183-eaec6698df4c`의 CMS 서명, 팀·앱 ID·인증서 일치, production APNs·디버그 비활성·기기 제한 부재를 검증한 뒤 EAS에 연결했다. 사용자가 다운로드한 APNs 키 `92J3AGDZ8K`의 EC P-256 형식을 확인하고 `com.eolmaa.app`에 연결했다. 푸시 키의 포털 권한과 실제 기기 전달은 별도 검증 대상이다. 비공개 서명 자료는 Git에서 제외된 `frontend/.secrets/ios/`와 `frontend/credentials.json`에 보관한다. 이후 브라우저 단계는 사용자만 수행하며 TestFlight 업로드는 아직 완료하지 않았다. 세부 기록은 `docs/release/ios-registration-2026-12-14.json`을 따른다.

## Firebase와 남은 발송 권한

Firebase는 Google의 앱 개발 서비스 모음이며 이번 연결은 Android FCM 푸시를 위한 것이다. 기존 Oracle 서버의 회원·지출·정산 DB를 이전하지 않는다. Firebase Analytics·Auth·Firestore를 새로 앱에 추가하지 않았다. iOS 알림은 APNs와 EAS 자격 증명으로 연결하며 Firebase iOS 앱을 별도로 만들 필요는 없다. [Expo FCM 안내](https://docs.expo.dev/push-notifications/fcm-credentials/)

`google-services.json`은 앱이 어느 Firebase 프로젝트를 사용하는지 알려 주는 **클라이언트 설정**이다. FCM 발송 권한을 가진 서비스 계정의 **비공개 JSON 키**와 다르다. 두 연결은 완료했지만 실제 Android 푸시 전달은 기기에서 검증해야 한다.

사용자는 Firebase의 역할을 설명받은 뒤 발송 키 생성을 요청했고 Cloud의 상업적 사용 계획 확인도 명시적으로 승인했다. 전용 계정 `expo-push-fcm@eolmaa-f8ed0.iam.gserviceaccount.com`에 **Firebase Cloud Messaging API 관리자** 역할만 지정하고 JSON 키를 발급했다. EAS에서 해당 계정이 `com.jeongchongmu.app`의 FCM v1 자격 증명으로 지정된 것을 재확인했다. 기본 Firebase Admin 계정의 키는 만들지 않았고 Play Store 제출 권한도 지정하지 않았다.

발급한 키의 Google OAuth 인증과 읽기 전용 IAM 권한 검사를 통과했다. `cloudmessaging.messages.create`는 허용되고 Firestore 데이터 읽기·Firebase Auth 회원 읽기·Cloud Storage 객체 읽기·프로젝트 IAM 정책 변경 권한은 없음을 확인했다. 실제 알림 발송은 0회다.

키 원문은 `frontend/.secrets/expo-push-fcm.json`에 보관하고 `.gitignore`로 제외했다. 브라우저 다운로드 원본은 이 경로로 이동했으며 문서·채팅·Git에는 비공개 키 원문을 기록하지 않았다. Google Cloud의 키 목록과 EAS 자격 증명에서 관리한다. 이 키 연결만으로 서버 푸시 설정·기기 등록·실수신까지 완료됐다고 간주하지 않는다.

## 의존성 경고

기존 minimatch override를 `11.0.8 → 11.0.10`으로 올려 low 경고를 해결했다. 최종 npm audit에는 `react-native-svg → css-select → css-what` 경로의 moderate 3개가 남아 있다. npm이 제시한 강제 수정은 `react-native-svg@10.0.0`으로의 주요 버전 하향이므로 적용하지 않았다. 현재 앱은 고정 SVG Circle 차트만 사용하고 SVG XML/URI/CSS 입력 API를 사용하지 않는다. 최신 Android/iOS 소스맵의 네이티브 배포 위치 목록에는 css-select/css-what이 없음을 확인했다. 이 결과는 이후 기능·의존성 변경에 대한 보장이 아니며 지원되는 upstream 수정 버전이 나오면 다시 점검한다. 최종 IPA/AAB 검토는 별도다.

2026-12-14 확인한 요구사항은 Google 신규 앱 target Android 16/API 36 이상, Apple 업로드 Xcode 26·iOS 26 SDK 이상이다. 설치된 React Native 기본 target SDK는 36이지만 최종 AAB의 값은 별도로 검사한다. [Google SDK 요건](https://support.google.com/googleplay/android-developer/answer/11926878?hl=ko), [Apple SDK 요건](https://developer.apple.com/support/upcoming-requirements/requirement-20260428a/)

Google 비공개 테스트 조건은 2023-11-13 이후 생성한 개인 계정에 적용된다. 내부 테스트만으로 충족되지 않고 조건 충족 후 별도 프로덕션 액세스 신청이 필요하다. [공식 안내](https://support.google.com/googleplay/android-developer/answer/14151465?hl=ko)

## 실행 명령

Expo·EAS·Node 명령은 모두 `frontend/`에서 실행한다.

```powershell
cd frontend
npm run store:check
npm test
npx tsc --noEmit
npx expo-doctor@latest
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform ios --profile production
```

`store:check`가 성공해도 외부 자격 증명·기기 QA·스토어 심사가 완료된 것은 아니다. 자동 증가 후 `app.json`의 versionCode/buildNumber 변경을 다음 빌드에도 보존한다. 기본 앱 버전 `1.0.0`은 자동 증가하지 않는다.

최초 Android AAB는 Play Console 내부 테스트에 수동 업로드해 확인할 수 있다. EAS 자동 제출을 이용하면 Play API용 서비스 계정 설정이 추가로 필요하다. iOS는 Apple 앱 레코드를 준비한 뒤 다음으로 업로드한다.

```powershell
npx eas-cli@latest submit --platform ios --latest
```

업로드 후 App Store Connect에서 빌드를 선택하고 등록정보·개인정보·심사 정보를 작성해 심사를 제출한다. TestFlight 업로드와 공개 출시는 별도다. [Expo Android 제출](https://docs.expo.dev/submit/android/), [Expo iOS 제출](https://docs.expo.dev/submit/ios/)

## 실기기 QA와 이미지 준비

- 모바일 데이터로 가입·로그인·인증메일·비밀번호 재설정·앱 완전 종료 후 재로그인을 확인한다.
- 두 일반 계정으로 모임 생성·초대·합류·지출 추가·분배·입금 확인/취소·정산 결과·공유 변경 반영을 확인한다.
- 개인 가계부·월별 소비·키보드·날짜 선택·뒤로 가기·작은 화면·오류 후 재시도를 확인한다.
- 알림 거부 상태에서도 기본 기능이 동작하는지, 허용 후 앱 종료 상태에서 푸시를 받고 올바른 화면으로 이동하는지 확인한다.
- 폐기용 계정으로 앱과 웹의 탈퇴·총무 인계·세션 폐기를 확인한다. 실제 사용자 계정으로 시험하지 않는다.
- 현재 배포 설정은 iPad 전용 지원을 제외한 아이폰용이다. 새 IPA의 `UIDeviceFamily=[1]`을 검사한 뒤 App Store Connect에서 새 빌드를 선택해 iPhone 스크린샷 요구사항을 확인한다. iPad에서 iPhone 호환 모드로 동작하는 경우의 기능 QA는 별도다. 이전 범용 빌드 `3`을 선택하면 iPad 스크린샷 요구사항이 남을 수 있다. [Apple 규격](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)
- 화면 캡처는 설치한 최신 빌드의 모임 목록, 지출 분배, 사람별 정산, 개인 가계부, 소비 통계를 사용한다. 실제 개인정보를 넣거나 존재하지 않는 기능을 합성하지 않는다.
- Play 피처 그래픽은 준비했으며 스토어별 실제 스크린샷은 남아 있다. 앱 아이콘·피처 그래픽이 스크린샷을 대체하지 않는다. 피처 그래픽 대체 텍스트 제안: ‘얼마 나옴? 모임 정산과 개인 가계부를 한곳에, 웃는 물음표 마스코트’.

## 이미지 생성 기록

내장 image_gen 도구로 기존 `eolmaa-mascot.png`를 참조해 불투명 정사각형 변형을 만들었다. 원본은 덮어쓰지 않았다. 생성본을 Expo 이미지 유틸리티로 각각 1024·512 픽셀로 인코딩하고 iOS용 RGB, Play용 RGBA PNG로 저장했다. 생성 프롬프트:

> Create a production mobile app icon based on the provided existing brand mascot image, for the Korean expense-splitting app 얼마 나옴. This is a technical format adaptation of an existing logo, not a redesign. Output exactly one square 1024x1024 image. Preserve the existing cream/yellow smiling question-mark mascot, brown outline, face, pose, proportions, colors and texture as closely as possible. Center the entire mascot including the circular dot in the square, with comfortable padding on every side so nothing is cropped by app icon masks. Replace only the transparent surrounding background with a uniform very pale warm cream (#FFF9ED) opaque background. No text, no other objects, no border, no rounded-corner clipping, no extra shadows. Background must cover the entire square and must be completely opaque. Keep the original mascot recognizable.

같은 도구·마스코트 참조로 피처 그래픽을 만들고 1024×500 RGB PNG로 인코딩했다. 생성 프롬프트:

> Create ONE polished Google Play feature graphic for the Korean expense splitting and personal ledger app. Wide horizontal canvas, exactly 1024 by 500 pixels, aspect ratio 2.048:1. Use the provided image ONLY as the existing brand mascot reference: preserve its recognizable smiling cream/yellow question-mark character with dark brown outline, peach cheeks, and round dot above. Put the entire mascot on the right, with generous safe padding; do not crop its head or body. On the left place these EXACT Korean words in crisp, large friendly dark brown typography: title '얼마 나옴?' and subtitle '모임 정산과 개인 가계부를 한곳에'. The title must be clearly readable. Warm pale cream background, tiny restrained yellow accent shapes, spacious layout matching the mascot. Modern friendly finance utility brand, simple and calm. No mock phone, no fabricated UI screenshots, no ratings, no awards, no price, no money-transfer claim, no store badges, no additional text. Keep all important content inside the middle 85% of canvas. Opaque background and square canvas corners.
