# Apple Guideline 2.1 추가 정보 대응

2026-12-16 저장소 기준 초안. 제출한 바이너리와 현재 작업 중인 코드는 다를 수 있으므로, 아래 설명과 화면 경로를 **실제로 제출한 빌드**에서 확인한다. 이 문서는 실기기 QA 완료·영상 촬영·심사 계정 생성·App Store Connect 제출을 증명하지 않는다.

## 제출 전 채울 항목

- 최신 정식 iOS를 설치한 실제 iPhone의 모델·iOS 버전·테스트 날짜·앱 버전·빌드 번호.
- 앱 실행부터 시작하는 화면 녹화와 심사자가 로그인 없이 열 수 있는 영상 링크 또는 심사 메시지 첨부 파일. Notes에도 영상의 링크 또는 첨부 파일명을 기재한다.
- 정상 로그인 가능한 심사 전용 일반 회원 계정과 샘플 모임·지출. 총무와 참여자의 화면을 각각 안내하려면 두 계정을 준비한다. 비밀번호는 저장소에 기록하지 않고 App Store Connect의 비공개 심사 정보에만 입력한다.
- 배포 국가, 지역별 기능 차이, 운영 중인 외부 서비스, 제3자 콘텐츠 권리 관계를 실제 제출 상태와 대조한다.
- 아래 영문 대괄호를 모두 채우거나 해당되는 문장으로 교체한다. 실기기에서 확인하지 않은 테스트 결과를 완료했다고 쓰지 않는다.

## 권장 촬영 순서

애플이 지정한 촬영 요건은 실제 기기·최신 OS·앱 실행부터 시작·일반적인 이용 흐름이다. 아래 순서와 3~5분 분량은 촬영을 위한 제안이며 애플이 정한 길이가 아니다.

1. iPhone 홈 화면에서 제출 빌드의 앱 아이콘을 눌러 실행한다. Expo Go나 웹 미리보기 대신 제출한 앱을 사용한다.
2. 촬영용 계정으로 가입 절차를 완료한다. 제출 빌드에 이메일 인증이 포함되어 있으면 그 과정도 보여준다. 로그아웃 후 다시 로그인한다.
3. 모임을 만들고 참여자를 추가한다. 지출 금액·결제자·부담자를 입력한 뒤 저장하고 사람별 분담액을 확인한다.
4. 모임 종료·정산 화면과 입금 확인 기록을 보여준다. 입금 확인은 실제 송금 기능이 아님을 자막으로 설명할 수 있다.
5. 개인 가계부에 내역을 입력하고 소비내역을 보여준다. 여행 기능은 제출 빌드에서 지원하는 외화·환율 입력/조회 화면을 보여준다.
6. 가입된 다른 테스트 회원과 공유된 모임에서 지출 내용 신고, 멤버의 신고·차단, 마이페이지의 차단한 사용자·내 신고를 보여준다. 총무/본인 등 권한에 따라 버튼이 다르므로 두 번째 테스트 계정을 준비한다.
7. 마이페이지 → 회원 탈퇴에서 안내 확인·비밀번호 재확인·최종 삭제까지 완료한다. 총무 인계가 필요한 경우 화면에서 후임을 선택한다. 삭제는 촬영용 계정으로 진행하고 심사용 로그인 계정은 유지한다.

## App Store Connect 영문 답변 초안

아래 본문은 심사 메시지 답변과 App Review Information의 Notes에 함께 사용한다. 로그인 정보는 별도의 Sign-in Information에도 입력한다. 기능명 옆의 한국어는 앱의 실제 버튼을 찾기 위한 안내다.

```text
Hello App Review Team,

Thank you for your message. Please find the requested information below.

1. Physical-device recording and testing
Recording: [VIDEO URL OR ATTACHED FILE NAME]
Device: [IPHONE MODEL], iOS [VERSION]
App: [VERSION], build [BUILD NUMBER]
Test date: [DATE]
[AFTER COMPLETING QA: We tested the submitted build on the physical device above.]
The recording starts with launching the app and demonstrates registration, login, group expense entry, settlement calculations, the personal ledger, reporting/blocking, and account deletion.

2. Purpose and audience
얼마 나옴? is for members of the general public aged 14 and above who want to track shared expenses with friends or travel companions and manage personal income and expenses. It calculates each participant's share and remaining settlement amounts, reducing manual calculations. It also provides a personal ledger and spending summaries. It is not restricted to a particular business or its employees.

3. Access and main features
An internet connection and an account are required. Review credentials are provided in App Review Information > Sign-in Information.
Sample group: [GROUP NAME]
[IF A SECOND ACCOUNT IS PROVIDED: Participant account credentials and the shared sample group are provided below: ENTER DETAILS IN APP STORE CONNECT ONLY.]
After login, open 모임 (Groups) and the sample group to view expenses. As the group manager, use 지출 추가 (Add Expense), select the payer and participants, and save. Open the group's settlement screen to review amounts and manually record payment confirmations. 가계부 (Ledger) and 소비내역 (Spending) provide personal records and summaries. No sample files or external hardware are needed.
In a shared group, expense details provide content reporting, and member management provides 신고 · 차단 (Report / Block) for other connected members. Review reports and blocked users under 마이페이지 > 차단한 사용자 · 내 신고.
Delete an account under 마이페이지 > 회원 탈퇴. Confirm the password and deletion notice; if required, select a successor group manager. Deletion removes the account; shared-record retention is explained on that screen and in our privacy policy.

4. External services
- Our own backend handles email/password authentication, records, and settlement logic, hosted on Oracle Cloud Infrastructure with database/backup storage in Tokyo, Japan.
- Google Gmail SMTP sends verification and password-reset emails.
- Expo Push Service and Apple APNs deliver optional iOS notifications. Android uses Google FCM.
- Frankfurter API provides reference foreign-exchange rates for travel expenses.
There are no payment processors, bank integrations, or AI services delivering the app's core functionality.

5. Regional differences
[CONFIRM BEFORE SUBMITTING: Features and content do not vary by user region within the app's available storefronts. The interface is in Korean, settlement amounts use KRW, and supported travel expenses can be entered in foreign currencies.]
[IF THERE ARE REGIONAL DIFFERENCES, REPLACE THE PREVIOUS SENTENCE WITH THE ACTUAL DIFFERENCES.]

6. Regulated services and third-party material
The app records expenses and calculates cost sharing. It does not hold or transfer funds, process payments, access bank accounts, or offer lending, trading, or investment advice. Payment confirmation is a manual record, not a bank verification.
[CONFIRM RIGHTS BEFORE SUBMITTING: We do not distribute protected third-party content requiring separate authorization beyond the software, fonts, and data used under their applicable licenses. Open-source notices are available in the app.]
[IF APPLICABLE, IDENTIFY AND ATTACH ANY REQUIRED AUTHORIZATION DOCUMENTS.]

7. In-App Purchase
No In-App Purchases, subscriptions, or paid feature unlocks are implemented. Users cannot purchase anything within the app.

Thank you.
```

## 제출 위치와 빌드 판단

- App Store Connect의 해당 제출 건에서 **Reply to App Review**로 7개 답변과 영상을 전달한다. 같은 정보와 영상 참조를 **App Review Information → Notes**에도 남긴다.
- 이번 통지는 구체적인 크래시·재현 절차를 제시하지 않고 추가 자료를 요구한다. 이 메시지만으로 새 빌드가 반드시 필요한 것은 아니다. 기존 빌드가 정상이고 설명만 보충하면 되는지 실제 상태에 맞춰 판단한다.
- 촬영 중 가입·탈퇴·신고·차단 또는 주요 기능의 문제가 확인되면 수정한 빌드를 테스트하고, 그 빌드로 영상을 다시 촬영해 제출한다.
- 메시지 말미의 Prevent Common Issues는 예방 안내다. 그 문단만으로 스크린샷·결제·기업 배포에 각각 위반이 확정되었다고 해석하지 않는다.

참고: [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), [Reply to App Review messages](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/reply-to-app-review-messages/).
