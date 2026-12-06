const test=require('node:test');
const assert=require('node:assert/strict');
const {integratedSpendingRecords,integratedSpendingSummary,integratedSpendingTrend,spendingQueryRange,integratedClosedSpendingGroups}=require('../src/features/spending/utils/integrated-spending');
const {spendingPeriod,groupSpendingBreakdowns}=require('../src/features/spending/utils/spending');
const {integratedLedger}=require('../src/features/ledger/utils/integrated-ledger');
const people=[{id:'self:me'},{id:'b'},{id:'c'},{id:'d'}];
const expense=(overrides={})=>({id:'same',name:'모임 식사',date:'2026-12-01',amount:120000,category:'meal',payer:'self:me',items:[{mode:'equal',amount:120000,people:people.map(p=>p.id)}],...overrides});
const group=(overrides={})=>({id:'trip',name:'여행',people,expenses:[expense()],payments:[],closed:true,...overrides});
const entry=(overrides={})=>({id:'same',kind:'expense',amount:5000,category:'cafe',date:'2026-12-01',title:'커피',...overrides});
const range={start:'2026-12-01',end:'2026-12-05'};
const summary=(source,filters={})=>integratedSpendingSummary(source.records,range,filters,source.groupRecords);

test('개인 소비와 모임 부담금을 합산하며 가계부 합계와 일치하고 결제액은 구별한다',()=>{
  const personal=[entry(),entry({id:'income',kind:'income',amount:100000,category:'salary'})];
  const source=integratedSpendingRecords(personal,[group()],'me');
  const result=summary(source);
  assert.equal(result.amount,35000n);assert.equal(result.paid,125000n);
  assert.equal(result.amount,integratedLedger(personal,[group()],'me','2026-12','2026-12-05').expense);
  assert.equal(result.personalExpense,5000n);assert.equal(result.groupExpense,30000n);
  assert.equal(new Set(source.records.map(row=>row.key)).size,2);
  assert.equal(result.groups[0].total,120000n);assert.equal(result.groupCount,1);
});

test('출처·카테고리·모임 필터가 합계와 차트에 동일하게 적용된다',()=>{
  const source=integratedSpendingRecords([entry()],[group()],'me');
  assert.equal(summary(source,{source:'personal'}).amount,5000n);
  assert.equal(summary(source,{source:'personal'}).groupCount,0);
  assert.equal(summary(source,{source:'group'}).amount,30000n);
  assert.equal(summary(source,{categoryId:'cafe'}).amount,5000n);
  assert.equal(summary(source,{eventId:'trip'}).amount,30000n);
  for(const filters of [{source:'all'},{source:'personal'},{source:'group'},{categoryId:'cafe'},{eventId:'trip'}]) {
    const result=summary(source,filters);
    assert.equal(integratedSpendingTrend(source.records,range.end,filters)[0].amount,result.amount);
    assert.equal(result.categories.reduce((sum,row)=>sum+row.amount,0n),result.amount);
  }
});

test('공유 원본 중복·정산 입금·사본은 중복 소비로 계산하지 않는다',()=>{
  const shared=group({sharing:{id:'shared',memberId:'self:me'},payments:[{from:'b',to:'self:me',amount:30000}],revisions:[{expenses:[expense()]}]});
  const source=integratedSpendingRecords([],[shared,{...shared,id:'shared:shared'}],'me');
  assert.equal(summary(source).amount,30000n);assert.equal(summary(source).groups[0].total,120000n);
});

test('다개월·비교 기간·전체 기간에 필요한 조회 범위를 확보하며 미래 지출은 제외한다',()=>{
  const month=spendingPeriod('month','2026-12-05');
  assert.deepEqual(spendingQueryRange(month),{start:'2026-07-01',end:'2026-12-05'});
  const year=spendingPeriod('year','2026-12-05');
  assert.equal(spendingQueryRange(year).start,'2025-01-01');
  assert.equal(spendingQueryRange(spendingPeriod('all','2026-12-05')).start,'');
  const custom=spendingPeriod('custom','2026-12-05',{start:'2026-01-01',end:'2026-11-30'});
  assert.ok(spendingQueryRange(custom).start<=custom.comparison.start);
  const source=integratedSpendingRecords([entry(),entry({id:'old',date:'2026-11-01',amount:7000}),entry({id:'future',date:'2026-12-06',amount:99999})],[],'me');
  assert.equal(integratedSpendingSummary(source.records,month.comparison).amount,7000n);
  assert.equal(integratedSpendingTrend(source.records,month.end)[0].amount,5000n);
  assert.equal(integratedSpendingTrend(source.records,month.end)[1].amount,7000n);
});

test('숨긴 사용자 카테고리를 유지하고 미연결 모임·잘못된 지출은 안내 대상으로 남긴다',()=>{
  const custom=[{id:'c_pets',kind:'expense',label:'반려동물',archived:true}];
  const bad=group({id:'bad',expenses:[expense({date:'bad'})]});
  const missing=group({id:'missing',people:[{id:'unknown'}]});
  const source=integratedSpendingRecords([entry({category:'c_pets'})],[bad,missing],'me',custom);
  assert.equal(summary(source).categories[0].label,'반려동물');assert.equal(source.issues.length,1);assert.equal(source.missingGroups.length,1);
});

test('개인·모임 수정과 삭제를 다음 집계에 반영하고 원본은 변경하지 않는다',()=>{
  const events=[group()],personal=[entry()],before=JSON.stringify([events,personal]);
  summary(integratedSpendingRecords(personal,events,'me'));assert.equal(JSON.stringify([events,personal]),before);
  assert.equal(summary(integratedSpendingRecords([entry({amount:1000})],events,'me')).amount,31000n);
  assert.equal(summary(integratedSpendingRecords(personal,[group({expenses:[]})],'me')).amount,5000n);
  assert.equal(summary(integratedSpendingRecords([],[],'me')).amount,0n);
});

test('안전 정수를 넘는 합계도 반올림 없이 통계·종료 모임 상세에 보존한다',()=>{
  const max=Number.MAX_SAFE_INTEGER;
  const sponsored=expense({amount:max,sponsored:true,items:[]});
  const events=[group({expenses:[sponsored,{...sponsored,id:'second'}]})];
  const source=integratedSpendingRecords([entry({amount:max})],events,'me');
  const result=summary(source);assert.equal(result.amount,BigInt(max)*3n);
  assert.equal(integratedClosedSpendingGroups(result.records,events)[0].amount,BigInt(max)*2n);
  assert.equal(groupSpendingBreakdowns(result.groups).total[0].amount,BigInt(max)*2n);
});
