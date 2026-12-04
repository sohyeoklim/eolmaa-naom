# 정총무 UI 리디자인

기존 `frontend/app/` 경로, API, 계정별 저장소, 지출 검증·분배·정산 계산을 유지한다. 참여자 기준 선택은 잔액을 보는 화면 상태만 바꾸며 서버 기록을 변경하지 않는다.

## 단계별 변경 파일과 확인 방법

| 단계 | 변경·생성 파일 | 실행 확인 |
| --- | --- | --- |
| 테마 | `frontend/src/shared/theme/tokens.ts`, `frontend/src/shared/theme/compat.js`, `frontend/app/_layout.tsx`, `frontend/assets/fonts/Pretendard-{Regular,SemiBold,Bold}.otf`, `frontend/assets/fonts/OFL.txt` | Pretendard, 흰 배경, 보더, 민트 컬러 |
| 공통 컴포넌트 | `frontend/src/shared/components/ui/{Button,Avatar,AmountText,EmptyState,ScreenHeader}.tsx`, `frontend/src/features/expense/components/ExpenseRow.tsx`, `frontend/src/features/settlement/components/BalanceSummaryCard.tsx` | 버튼 눌림·비활성, 이니셜, 원화, 잔액 색상 |
| 모임 목록 | `frontend/src/features/group/components/GroupsList.tsx`, `frontend/src/pages/group/GroupsScreen.js`, `frontend/src/pages/layouts/BottomTabs.js`, `frontend/src/features/account/components/Screen.js`, `frontend/app/(tabs)/index.tsx` | 진행 중 모임·당겨서 새로고침·지난 모임 관리 연결·빈 모임 삭제, 새 모임 진입, 탭 아이콘, FAB |
| 모임 상세 | `frontend/src/features/group/components/GroupDetail.tsx`, `frontend/src/pages/group/GroupScreen.js`, `frontend/app/group/[id].tsx` | 참여자 기준, 잔액, 월별 지출, 기존 참여자 관리·수정·종료 |
| 지출 추가 | `frontend/src/features/expense/components/expense-ui.js`, `frontend/src/shared/components/feedback.js`, `frontend/src/pages/expense/ExpenseScreen.js`, `frontend/src/shared/components/workspace-ui.js`, `frontend/src/shared/components/CalendarField.js` | 금액 → 결제자·참여자 → 분할 → 저장, 수정 취소 |
| 나머지 화면 | `frontend/src/features/friend/components/{FriendsList,FriendDetail}.tsx`, `frontend/src/features/spending/components/SpendingView.tsx`, `frontend/src/features/settlement/components/SettlementView.tsx`, `frontend/src/pages/{friend,spending,settlement}/`, `frontend/app/(tabs)/{friends,spending}.tsx`, `frontend/app/{friend,settle}/[id].tsx` | 친구 잔액·월별 지출, 개인 소비 통계·필터·내역, 사람별 정산 |
| 기존 스타일 연결 | `frontend/src/features/user/components/AuthScreen.js`, `frontend/app/sign-in.tsx`, `frontend/app/+not-found.tsx`, `frontend/package.json`, `frontend/package-lock.json`, `README.md` | 로그인·가입·계정·새 모임·날짜 선택 |

색상·간격 값은 `frontend/src/shared/theme/tokens.ts`에만 정의한다. `frontend/src/shared/theme/compat.js`는 기존 UI에서 같은 토큰을 사용하기 위한 호환 이름이다. 데이터 목록은 FlatList/SectionList, 지출은 월별 SectionList, 폼은 정적 헤더를 갖는 FlatList를 사용한다. SafeAreaView와 useSafeAreaInsets로 하단·탭바·FAB·선택 시트 여백을 반영하며 키보드가 나타나면 FAB를 숨긴다.

## 실행·확인

기존 API 서버를 켠 뒤 프로젝트 루트에서 실행한다.

```sh
# 저장소 루트에서 시작
cd frontend
npx expo start --clear
```

`w`로 웹, `a`로 Android 에뮬레이터를 연다. 실제 기기는 기존 API 주소 설정과 Expo Go 또는 개발 빌드를 사용한다. iOS 시뮬레이터에는 macOS가 필요하다.

1. 로그인 후 모임 → 친구 → 소비내역 → 계정 탭을 누른다.
2. 각 탭 FAB로 지출 모달을 열고 모임을 고른 뒤 닫아 원래 탭으로 돌아오는지 확인한다.
3. 모임 상세에서 기준 참여자를 바꾼다. 받을 돈은 `#2FA37F`, 줄 돈은 `#FF652F`여야 한다. 총 지출·부담액은 중립색이다.
4. 월별 지출의 ‘빌려준 돈/빌린 돈’을 확인한다. 행의 금액은 해당 지출의 결제·부담 차액이고, 실제 송금 확인은 상단 잔액에 반영된다.
5. 지출 추가에서 금액 입력 → 균등/금액 전환 → 저장 → 모임으로 복귀를 확인한다. 결제자 선택, 내가 살게, 메뉴 추가·삭제, 수정 취소도 확인한다.
6. 친구 상세의 전체 모임 잔액·월별 지출과 정산할 모임 선택을 확인한다.
7. 잔액 카드의 **중간정산**에서 현재 남은 송금과 이력을 확인한다. 모임 진행 중에도 실제 송금 후 입금 확인·취소가 가능하고, 지출은 계속 추가할 수 있다. 종료된 모임에서는 최종 정산을 확인한다.

## 모델에 따른 표시 범위

- 회원과 모임 참여자의 본인 매핑이 없으므로 임의의 참여자를 ‘나’로 추정하지 않는다. 모임 상세는 선택한 참여자, 친구 상세는 그 친구 기준임을 명시한다.
- 모임 목록의 남은 정산은 모든 참여자의 남은 송금 합계이며 개인의 받을 돈이 아니다.
- 비율 계산은 기존 기능에 없어 ‘비율 · 준비 중’을 비활성 상태로 표시한다. 저장은 기존 균등/금액 분할을 사용한다.
- 지출 이름 아래에서 식사·술자리·카페·간식·교통비·차량비·숙박비·장보기·쇼핑·문화·여가·기타 카테고리를 선택한다. 간식은 과자·빵·아이스크림 등 가벼운 먹거리를 포함한다. 차량비는 주유·충전·주차·통행료·렌터카를 포함한다. 선택한 ID는 기존 계정 JSON의 지출 `category`에 저장하고 목록·상세에서 같은 라벨과 아이콘을 사용한다. 기존 기록과 선택하지 않은 지출은 미분류로 표시하며 임의로 추정하지 않는다.

## 검증

UI 리디자인 시점에는 기존 테스트 20개, TypeScript 검사, Android·iOS·웹 번들 생성을 통과했고 계정·계산 로직을 유지했다. 이후 요청한 중간정산과 총액 자동 조정을 추가하면서 AccountProvider의 송금 확인 조건과 expense-draft의 합산 기능을 확장했다. 계정별 API·저장소와 기존 분배 계산은 유지한다.

## 후속 동작 변경

- 사용자 화면의 ‘참여자’를 ‘멤버’로 통일했다.
- 잔액 카드 버튼은 ‘중간정산’이다. 진행 중인 모임을 종료하지 않고 현재 송금 경로·금액, 멤버별 잔액, 중간정산 확인·취소 내역을 볼 수 있다. 송금 기록은 기존 `payments`에 `kind: interim/final`로 구분해 보관하며 옛 기록은 그 외 송금으로 표시한다. 조회만으로 기록을 만들지 않는다.
- 중간정산의 입금 확인은 현재 화면에서 계산된 송금 1건 전체를 실제 송금한 것으로 기록한다. 같은 송금의 중복 확인과 바뀐 금액을 거부하고, 이후 지출에도 기존 송금을 반영한다. 취소하면 이력은 남기고 잔액을 다시 계산한다.
- 금액 분할에서 총 결제금액을 먼저 입력하지 않으면 모든 메뉴의 멤버별 부담액 합계로 자동 갱신한다. 총액을 먼저 입력했거나 기존 지출을 수정하는 경우 합계가 다르면 차액을 안내한다. ‘총 결제금액을 합계로 조정’을 누르거나 저장 시 조정을 확인하면 합계를 적용한다. 확인 전에는 임의로 덮어쓰지 않는다. 조정 후에는 자동 합산을 이어간다.
- 계정 화면은 프로필 요약과 메뉴를 먼저 보여준다. ‘내 정보 수정’으로 폼을 열고 저장·취소하면 닫힌다. 다른 탭을 다녀와도 처음에는 수정 폼을 숨긴다.
- 관련 파일: `frontend/src/features/settlement/utils/payment-records.js`, `frontend/src/features/expense/utils/expense-draft.js`, `frontend/src/features/account/hooks/AccountProvider.js`, `frontend/src/pages/expense/ExpenseScreen.js`, `frontend/src/pages/settlement/SettleScreen.js`, `frontend/src/features/settlement/components/SettlementView.tsx`, `frontend/src/features/settlement/components/BalanceSummaryCard.tsx`, `frontend/src/features/friend/components/FriendDetail.tsx`, `frontend/src/features/user/components/AuthScreen.js`, `frontend/src/features/expense/components/expense-ui.js`, `frontend/src/shared/components/feedback.js`, `frontend/src/features/group/components/EventForm.js`, `frontend/src/features/settlement/utils/settlement.js`(오류 문구), `frontend/src/features/settlement/utils/settlement-summary.js`, `frontend/app/_layout.tsx`, `frontend/tests/{expense-draft,payment-records}.test.js`.
- 자동 테스트 27개와 TypeScript 검사, 테스트 API를 통한 계정 수정 폼·총액 자동 합산·차액 조정 저장·중간정산 확인 및 취소·이후 지출 계산을 검증했다.

## 결제자별 송금 경로 보정

기존에는 사람별 순잔액을 계산한 뒤 멤버 순서로 채무자와 채권자를 연결했다. 이 방식은 B가 A에게 중간정산을 마친 다음 C가 새로 결제해도 B의 새 부담금을 A에게 보내도록 안내할 수 있었다.

이제 지출별 부담자→결제자 채무를 유지하고 확인된 송금을 그 관계에서 차감한다. 양방향 채무와 순환 채무는 상계한다. 송금 건수 최소화보다 실제 결제 관계를 우선하며, 기존 송금 기록 자체는 수정하지 않는다. 이전 방식으로 모두 정산된 기록은 잔액 0을 유지한다. 받을 돈과 줄 돈이 동시에 남는 멤버는 각각의 송금 합계를 표시한다.

회귀 사례: A가 125,000원을 5명이 나눠 결제 → B가 A에게 25,000원 중간정산 → C가 125,000원을 5명이 나눠 결제하면 B의 다음 송금은 **C에게 25,000원**이다. A에게 같은 금액을 보내는 오래된 확인 요청은 거부한다.

실제 DB 대신 일회용 메모리 API로 360/390px 모바일 폭과 1280px 화면, Pretendard, 금액 색상, 월별 지출, 친구 상세, 균등→금액 전환·저장, 모임 종료·정산, 네 탭의 FAB·복귀를 확인했다. 실제 Android/iOS의 키보드·제스처·노치 동작은 기기에서 추가 확인해야 한다.

폰트 출처: [Pretendard v1.3.9](https://github.com/orioncactus/pretendard/tree/v1.3.9). 로컬 OTF를 expo-font로 로드하고 SIL Open Font License를 포함한다. 아이콘은 `@expo/vector-icons`의 Ionicons를 사용한다.

## 모임 목록·삭제 동작 (2026-12-03)

- 메인 목록은 진행 중인 모임과 해당 모임의 정산 합계만 표시한다. 하단 ‘지난 모임도 보기’는 `/account/groups?filter=closed`로 연결한다. 마이페이지에서 직접 진입하면 기존 전체 목록을 유지한다.
- 앱의 RefreshControl과 웹의 터치/마우스 당기기를 지원한다. 작성·저장·확인 중에는 갱신을 제한하고, 짧은 드래그·가로 이동·취소·멀티터치는 새로고침하지 않는다.
- 진행 중인 모임의 총무가 지출을 길게 누르면 삭제 확인창을 연다. 송금 기록은 보존하고 남은 정산을 다시 계산한다. 종료/정산확정/공유 조회 전용 모임의 지출은 삭제하지 않는다.
- 지출·입금·과거 정산 사본에 금액 기록이 없는 미확정 모임만 삭제한다. 공유 멤버·초대·링크·알림/리마인더 정리는 계정 데이터 저장과 같은 트랜잭션으로 처리하며 실패 시 모두 되돌린다.
- 정산 완료는 종료 모임 상세에서 계속 가능하다. 모든 입금 확인 알림도 해당 모임 상세로 연결한다.
- 차수 추가 버튼과 설명 아이콘은 차수 유무와 관계없이 왼쪽에 놓는다.
