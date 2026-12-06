const test=require('node:test');
const assert=require('node:assert/strict');
const {integratedLedger}=require('../src/features/ledger/utils/integrated-ledger');
const people=[{id:'self:me',name:'나'},{id:'b'},{id:'c'},{id:'d'}];
const expense=(overrides={})=>({id:'meal',name:'식사',date:'2026-12-01',amount:120000,category:'meal',payer:'self:me',items:[{mode:'equal',amount:120000,people:people.map(p=>p.id)}],...overrides});
const group=(overrides={})=>({id:'trip',name:'여행',people,expenses:[expense()],payments:[],...overrides});
const calc=(events=[group()],personal=[])=>integratedLedger(personal,events,'me','2026-12','2026-12-05');

test('12만원 결제와 3만원 소비·9만원 받을 돈을 구분한다',()=>{
  const result=calc();
  assert.equal(result.expense,30000n);assert.equal(result.groupPaid,120000n);assert.equal(result.receivable,90000n);assert.equal(result.payable,0n);
  assert.equal(result.entries[0].total,120000);assert.equal(result.entries[0].amount,30000);
});
test('정산 입금·입금 취소·확정과 차수 사본은 소비·일반 수입을 바꾸지 않는다',()=>{
  const payments=['b','c','d'].map(from=>({id:from,from,to:'self:me',amount:30000,at:'2026-12-02T00:00:00Z'}));
  const result=calc([group({payments,revisions:[{expenses:[expense()]}]})]);
  assert.equal(result.expense,30000n);assert.equal(result.income,0n);assert.equal(result.receivable,0n);
  assert.equal(calc([group({payments:payments.map(p=>({...p,voided:true}))})]).receivable,90000n);
  assert.equal(calc([group({payments,closed:true,settlementFinalized:true})]).expense,30000n);
});
test('원본 수정·삭제·부담금 변경이 다음 계산에 반영되며 원본은 보존된다',()=>{
  const original=group();const before=JSON.stringify(original);
  const direct=expense({items:[{mode:'direct',amount:120000,shares:{'self:me':60000,b:20000,c:20000,d:20000}}]});
  assert.equal(calc([group({expenses:[direct]})]).expense,60000n);
  assert.equal(calc([group({expenses:[]})]).expense,0n);
  calc([original]);assert.equal(JSON.stringify(original),before);
});
test('개인 기록과 모임 기록의 ID가 같아도 출처를 구분하고 공유 원본은 한 번만 집계한다',()=>{
  const personal={id:'meal',revision:1,kind:'expense',amount:5000,category:'meal',date:'2026-12-01',title:'개인 점심',memo:'비공개'};
  const shared=group({sharing:{id:'shared',memberId:'self:me'}});
  const result=calc([shared,{...shared,id:'shared:shared'}],[personal]);
  assert.equal(result.expense,35000n);assert.equal(result.personalExpense,5000n);assert.equal(result.entries.length,2);assert.equal(result.categories[0].amount,35000n);
});
test('공유 모임의 내 멤버를 사용하며 미연결·잘못된 기록은 안내 대상으로 남긴다',()=>{
  assert.equal(calc([group({readOnly:true,sharing:{id:'s',memberId:'b'}})]).payable,30000n);
  const missing=group({people:people.map(p=>({...p,id:p.id==='self:me'?'unknown':p.id}))});
  assert.equal(calc([missing]).missingGroups.length,1);
  assert.equal(calc([group({expenses:[expense({date:'bad'})]})]).issues.length,1);
});
test('소비는 발생월, 미정산은 전체 기간 기준이며 0원 부담 대신 결제도 구분한다',()=>{
  const past=group({expenses:[expense({date:'2026-11-01'})]});
  assert.equal(calc([past]).expense,0n);assert.equal(calc([past]).receivable,90000n);
  const zero=expense({items:[{mode:'equal',amount:120000,people:['b','c','d']}]});
  const result=calc([group({expenses:[zero]})]);assert.equal(result.expense,0n);assert.equal(result.groupPaid,120000n);assert.equal(result.entries[0].amount,0);
});
