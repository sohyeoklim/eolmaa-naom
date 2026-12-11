const {pageTitles}=require('../../features/user/utils/account-page-titles');
function pageTitle(path,params={}) {
 const titles={'/':'모임','/groups':'모임','/friends':'친구','/ledger':'가계부','/spending':'소비내역','/account':'마이페이지','/notifications':'알림','/feature-guide':'기능 설명','/welcome':'함께 쓴 돈 정산하기','/sign-in':params.mode==='signup'?'회원가입':'로그인','/group/new':'새 모임','/expense/new':params.expenseId?'지출 수정':'지출 추가','/ledger/new':'가계부 기록'};
 if(titles[path])return titles[path];
 if(path.startsWith('/account/'))return pageTitles[path.split('/')[2]]||'마이페이지';
 if(path.startsWith('/group/'))return '모임 상세';
 if(path.startsWith('/friend/'))return '친구 상세';
 if(path.startsWith('/expense/'))return '지출 상세';
 if(path.startsWith('/settle/'))return '정산 내역';
 if(path.startsWith('/ledger/day/'))return '날짜별 내역';
 if(path.startsWith('/ledger/'))return '가계부 내역';
 if(path.startsWith('/join/'))return '지난 모임 합류';
 if(path.startsWith('/legal/'))return path.endsWith('/terms')?'서비스 이용약관':path.endsWith('/licenses')?'오픈소스 라이선스':'개인정보 처리방침';
 return '페이지를 찾을 수 없어요';
}
module.exports={pageTitle};
