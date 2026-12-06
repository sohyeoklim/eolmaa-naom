const test=require('node:test');
const assert=require('node:assert/strict');
const {categoryChartData,monthlyChartData}=require('../src/features/spending/utils/chart-data');
const {expenseCategory,selectableExpenseCategories}=require('../src/features/expense/utils/expense-categories');
const {ledgerPayload,ledgerSummary,ledgerCategories}=require('../src/features/ledger/utils/ledger');
const {spendingRecords}=require('../src/features/spending/utils/spending');

test('원형 차트는 0원·빈 데이터·한 카테고리와 큰 정수 합계를 정확하게 처리한다',()=>{
  assert.equal(categoryChartData([]).total,0n);assert.deepEqual(categoryChartData([{id:'a',label:'없음',amount:0}]).slices,[]);
  const single=categoryChartData([{id:'a',label:'식사',amount:100}]);assert.equal(single.slices[0].fraction,1);assert.equal(single.slices[0].percentage,100);
  const large=categoryChartData([{id:'a',label:'a',amount:9007199254740991n},{id:'b',label:'b',amount:9007199254740991n}]);
  assert.equal(large.total,18014398509481982n);assert.equal(large.slices[0].fraction,.5);assert.equal(large.slices.reduce((sum,row)=>sum+row.fraction,0),1);
});
test('많은 카테고리는 나머지 묶음으로 요약하고 원본 합계를 유지한다',()=>{
  const data=Array.from({length:10},(_,i)=>({id:String(i),label:String(i),amount:i+1}));
  const result=categoryChartData(data);assert.equal(result.slices.length,7);assert.equal(result.total,55n);
  assert.equal(new Set(result.slices.map(slice=>slice.color)).size,7);
  assert.equal(result.slices.reduce((sum,row)=>sum+row.amount,0n),55n);assert.equal(result.slices.at(-1).id,'chart-remainder');
});
test('월별 막대는 원화 정수를 바꾸지 않고 최대 금액에 비례한다',()=>{
  const result=monthlyChartData([{month:'2026-10',amount:0},{month:'2026-11',amount:5000},{month:'2026-12',amount:10000}]);
  assert.deepEqual(result.map(row=>row.ratio),[0,.5,1]);assert.equal(result[1].amount,5000n);
});
test('직접 만든 카테고리는 숨긴 뒤에도 기존 기록과 통계에서 분리해 보존한다',()=>{
  const custom=[{id:'c_pet',kind:'expense',label:'반려동물',archived:true}];
  assert.equal(expenseCategory('c_pet',custom).label,'반려동물');assert.ok(!selectableExpenseCategories(custom).some(item=>item.id==='c_pet'));
  assert.ok(ledgerCategories('expense',custom,'c_pet').some(item=>item.id==='c_pet'));
  assert.equal(ledgerSummary([{kind:'expense',amount:5000,category:'c_pet'}],custom).categories[0].label,'반려동물');
  assert.equal(expenseCategory('c_other',[],'다른 총무의 분류').label,'다른 총무의 분류');
});
test('사용자 분류가 지출 파싱과 개인 입력 검증에 유지되고 동명 분류도 ID로 구별된다',()=>{
  const custom=[{id:'c_pet',kind:'expense',label:'반려동물',archived:false}];
  const draft={id:'e',expectedRevision:0,kind:'expense',amount:'5000',category:'c_pet',date:'2026-12-01',title:'사료',memo:''};
  assert.ok(ledgerPayload(draft,'2026-12-05',custom).value);assert.ok(ledgerPayload(draft,'2026-12-05').errors.category);
  const source=spendingRecords([{id:'g',people:[{id:'self:u'}],expenses:[{id:'e',amount:5000,payer:'self:u',date:'2026-12-01',category:'c_pet',categoryLabel:'이전 이름',sponsored:true}]}],'u',custom);
  assert.equal(source.records[0].categoryId,'c_pet');assert.equal(source.records[0].categoryLabel,'반려동물');
});
