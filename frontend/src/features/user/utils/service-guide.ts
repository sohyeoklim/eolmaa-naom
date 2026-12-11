export const welcomeBenefits = [
  {id:'alcohol',icon:'beer-outline',title:'술 안 마신 친구 몫도 따로',description:'음식값은 함께, 술값은 마신 사람끼리 나눠요.'},
  {id:'changes',icon:'refresh-outline',title:'뒤늦게 추가한 택시비도 반영',description:'지출을 추가하거나 바꾸면 각자의 부담액과 주고받을 돈을 다시 계산해요.'},
  {id:'ledger',icon:'book-outline',title:'내 몫은 가계부에 자동으로',description:'모임에서 내가 부담한 금액도 가계부에 함께 보여요. 다시 적을 필요 없어요.'},
] as const;

// Public example only: the preview uses the same calculation as actual group settlements.
export const welcomeSettlementExample = {
  people:[{id:'me',name:'나'},{id:'garam',name:'가람'},{id:'narae',name:'나래'}],
  expenses:[
    {id:'meal',name:'식사',payer:'me',amount:60000,items:[{mode:'equal',amount:60000,people:['me','garam','narae']}]},
    {id:'cafe',name:'카페',payer:'garam',amount:18000,items:[{mode:'equal',amount:18000,people:['me','garam','narae']}]},
    {id:'taxi',name:'택시',payer:'narae',amount:12000,items:[{mode:'equal',amount:12000,people:['garam','narae']}]},
  ],
};

export const guideFeatures = [
  {
    id: 'group', number: '01', icon: 'people-outline', label: '모임 생성 및 지출',
    title: '함께 쓴 돈,\n각자의 몫까지 깔끔하게.',
    description: '친구들과 모임을 만들고 누가 얼마를 결제했는지 기록해요. 지출마다 함께 나눌 사람을 고르면 각자의 부담금을 계산해요.',
    highlights: ['균등 N빵 · 메뉴별 · 비율 분담', '술값 제외 · 이건 내가 살게', '받을 돈 · 보낼 돈 확인'],
    details: [
      ['모임 만들기', '모임 이름과 날짜를 정하고 함께할 멤버를 추가해요.'],
      ['지출 기록', '결제자·금액·날짜·카테고리를 입력하고, 지출마다 나눌 사람을 선택해요.'],
      ['다양한 분담', '똑같이 나누거나 메뉴마다 계산할 멤버를 고르고, 60:40 같은 비율로 나눌 수 있어요.'],
      ['상황별 계산', '술값은 마신 사람끼리 나누고, 내가 사준 비용은 다른 사람에게 청구하지 않아요.'],
      ['정산 관리', '진행 중에는 중간정산을 보고, 종료 후에는 최종정산·입금 확인·정산 완료를 진행해요. 결과를 복사해 전달할 수도 있어요.'],
    ],
    background: '#EDF9F5', ink: '#236B56',
  },
  {
    id: 'travel', number: '02', icon: 'airplane-outline', label: '여행 생성 및 지출',
    title: '예약금부터 현지 결제까지,\n여행 경비를 한곳에.',
    description: '국내·해외여행을 만들고 출발 전 결제부터 여행 중 지출까지 모아요. 여행에서도 지출마다 참여자와 분담 방식을 다르게 정할 수 있어요.',
    highlights: ['출발 전 · 여행 일차별 기록', '외화 입력 · 원화 환산', '여행 전체 경비와 내 부담금'],
    details: [
      ['여행 만들기', '일정과 멤버를 정하고 국내여행 또는 해외여행을 선택해요.'],
      ['여행 경비 기록', '항공권·숙소 등 미리 결제한 비용과 여행 중 지출을 날짜별로 확인해요.'],
      ['외화 지출', '현지 통화로 입력하고 결제일 기준 자동 환율 또는 직접 입력한 환율로 원화 환산해요.'],
      ['여행 정산', '여행 전체 경비와 사람별 부담금을 확인하고 원화로 정산해요.'],
    ],
    background: '#EEF4FF', ink: '#365B92',
  },
  {
    id: 'ledger', number: '03', icon: 'calendar-outline', label: '가계부',
    title: '일상 지출과\n모임에서 쓴 내 몫을 함께.',
    description: '개인 수입·지출을 기록하고, 모임과 여행에서 내가 부담한 금액도 함께 확인해요. 모임의 내 몫은 가계부에 다시 적지 않아도 돼요.',
    highlights: ['개인 수입 · 지출 기록', '모임 내 부담금 자동 반영', '소비 달력 · 월별 소비 목표'],
    details: [
      ['개인 기록', '금액·날짜·카테고리·메모를 입력하고 필요하면 수정하거나 삭제해요.'],
      ['실질 소비', '개인 지출과 모임의 내 부담금을 합산해요. 정산으로 주고받은 돈은 수입·소비에 중복 계산하지 않아요.'],
      ['달력 조회', '날짜를 눌러 그날의 개인 기록과 모임 부담금을 함께 확인해요.'],
      ['나만의 분류', '생활에 맞는 수입·지출 카테고리를 직접 만들 수 있어요.'],
      ['월별 소비 목표', '목표와 사용률·남은 금액을 확인하고, 80%·100% 도달 알림을 설정해요. 다음 달 목표도 미리 정할 수 있어요.'],
    ],
    background: '#FFF5E6', ink: '#855B23',
  },
  {
    id: 'friends', number: '04', icon: 'person-add-outline', label: '친구와 모임의 관계',
    title: '사람은 친구로,\n함께 쓴 돈은 모임으로.',
    description: '친구는 함께할 사람을 저장하는 곳, 모임은 그 사람들과 쓴 돈을 기록하는 곳이에요. 자주 만나는 멤버를 묶어 다음 모임에도 불러와요.',
    highlights: ['이름 등록 · 회원 친구 요청', '자주 만나는 친구 그룹', '모임 초대 · 함께 내역 확인'],
    details: [
      ['친구 등록', '이름만 직접 등록하거나, 상대방의 가입 이메일로 친구 요청을 보내요.'],
      ['친구 그룹', '대학 동기·회사 동료처럼 자주 만나는 사람들을 묶어 저장해요.'],
      ['모임에 활용', '저장한 친구나 친구 그룹을 선택해 새 모임을 만들어요. 같은 멤버와도 모임별 지출은 따로 관리해요.'],
      ['회원 초대와 역할', '연결된 회원 친구를 초대하면 수락한 멤버도 내역을 볼 수 있어요. 총무는 지출·정산을 관리하고 참여자는 공유된 내역을 확인해요.'],
    ],
    background: '#F3EFFF', ink: '#68518E',
  },
  {
    id: 'spending', number: '05', icon: 'stats-chart-outline', label: '소비내역 분석',
    title: '얼마를 썼는지 넘어,\n어디에 어떻게 썼는지.',
    description: '개인 지출과 모임·여행의 내 부담금을 모아 소비 흐름을 살펴봐요. 내가 대신 결제한 금액과 실제로 부담한 금액을 구분해요.',
    highlights: ['최근 6개월 소비 추이', '카테고리별 비중 · 기간 비교', '개인 · 모임별 소비 분석'],
    details: [
      ['통합 소비', '개인 소비와 모임의 내 부담금 합계, 두 소비의 구성을 확인해요.'],
      ['기간과 필터', '이번 달·지난달·올해·전체·직접 선택 기간으로 보고 출처·모임·카테고리로 좁혀봐요.'],
      ['월별 추이와 비교', '최근 6개월 막대그래프와 이전 기간 대비 변화를 살펴봐요.'],
      ['카테고리별 비중', '식비·교통·쇼핑 등 어디에 많이 썼는지 도넛 차트로 확인해요.'],
      ['모임별 분석', '모임 전체 지출과 내가 부담한 금액을 각각 확인할 수 있어요.'],
    ],
    background: '#FFF0EC', ink: '#A24F35',
  },
] as const;

export type GuideFeature = typeof guideFeatures[number];
export type GuideFeatureId = GuideFeature['id'];

export const settlementStages = [
  {number:'01', title:'모임 중에는 기록해요', steps:[
    ['모임 만들기', '함께할 사람과 모임 날짜를 정해요.'],
    ['지출 등록', '결제자와 함께 나눌 사람을 골라 기록해요.'],
    ['중간정산 확인', '현재 부담금과 받을 돈·보낼 돈을 살펴봐요.'],
  ]},
  {number:'02', title:'모임이 끝나면 정산해요', steps:[
    ['모임 끝내기', '빠진 지출이 없는지 확인하고 기록을 마쳐요.'],
    ['최종정산 확인', '누가 누구에게 얼마를 보낼지 확인해요.'],
  ]},
  {number:'03', title:'모두 받았다면 마무리해요', steps:[
    ['입금 확인', '멤버가 직접 송금한 뒤, 총무가 실제 입금을 확인해요.'],
    ['정산 완료', '남은 송금이 없으면 총무가 내역을 확정해요.'],
  ]},
] as const;
