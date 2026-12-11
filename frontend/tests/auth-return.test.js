const test=require('node:test'),assert=require('node:assert/strict');
const {safeReturnTo,currentReturnTo}=require('../src/features/user/utils/auth-return');
test('모임·정산·지출 링크의 원래 경로와 필요한 매개변수를 보존한다',()=>{
 assert.equal(currentReturnTo('/group/dinner',{id:'dinner'}),'/group/dinner');
 assert.equal(currentReturnTo('/expense/meal',{id:'meal',groupId:'dinner'}),'/expense/meal?groupId=dinner');
 assert.equal(currentReturnTo('/settle/dinner',{id:'dinner'}),'/settle/dinner');
 assert.equal(safeReturnTo('/account/groups?filter=completed'),'/account/groups?filter=completed');
});
test('외부 주소·인증 화면·중첩 복귀 주소·알 수 없는 경로는 복귀 대상으로 사용하지 않는다',()=>{
 for(const value of ['https://evil.example','//evil.example','/\\evil','/welcome','/sign-in','/unknown','/group/%2f%2fevil',null,['/groups']])assert.equal(safeReturnTo(value),null,String(value));
 assert.equal(safeReturnTo('/groups?returnTo=https%3A%2F%2Fevil.example'),'/groups');
});
