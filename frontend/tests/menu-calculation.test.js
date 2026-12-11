const test=require('node:test'),assert=require('node:assert/strict');
const {syncSplitTotal,normalizeExpense,validateExpenseDraft,setAlcoholCondition}=require('../src/features/expense/utils/expense-draft');
const {allocations}=require('../src/features/settlement/utils/settlement');
const {describeExpense}=require('../src/features/settlement/utils/settlement-summary');
const {foreignMenuDraft,foreignMenuTotal,seedForeignMenuDraft,applyTravelTotal}=require('../src/features/expense/utils/travel-expenses');
const order=['a','b','c'];
const draft=()=>({id:'bill',name:'저녁',payer:'a',category:'meal',splitMode:'menus',amount:'',items:[
  {id:'soup',name:' 김치찌개 ',amount:'10001',mode:'equal',people:['a','b'],shares:{}},
  {id:'rice',name:'볶음밥',amount:'6000',mode:'equal',people:['b','c'],shares:{}}
]});

test('메뉴별 가격 합계와 선택 멤버의 부담액은 저장·재조회·정산·공유에서 일치한다',()=>{
  const value=syncSplitTotal(draft());
  validateExpenseDraft(value,order);
  const saved=JSON.parse(JSON.stringify(normalizeExpense(value)));
  assert.equal(saved.amount,16001);assert.equal(saved.items[0].name,'김치찌개');
  assert.deepEqual(allocations(saved,order),{a:5001,b:8000,c:3000});
  assert.match(describeExpense(saved,order.map(id=>({id,name:id}))).items[0],/김치찌개 10,001원/);
  assert.equal(syncSplitTotal({...value,items:value.items.slice(1)}).amount,'6000');
  assert.equal(syncSplitTotal({...value,amount:'20000'},true).amount,'20000');
});

test('메뉴명·가격·계산할 멤버가 빠지거나 가격 범위를 벗어나면 저장을 막는다',()=>{
  const value=syncSplitTotal(draft());
  for(const patch of [{name:' '},{amount:''},{amount:'0'},{amount:'-1'},{amount:'1.5'},{amount:String(Number.MAX_SAFE_INTEGER+1)},{people:[]}]){
    assert.throws(()=>validateExpenseDraft({...value,items:[{...value.items[0],...patch},value.items[1]]},order),error=>error.field==='split');
  }
  const invalid={...draft(),items:[{...draft().items[0],amount:'invalid'}]};
  assert.equal(syncSplitTotal(invalid),invalid);
});

test('메뉴별 술값 제외는 메뉴 가격을 덮어쓰지 않고 선택한 멤버에게만 술값을 더한다',()=>{
  const value={...draft(),category:'drinks',items:[draft().items[0]]};
  let split=setAlcoholCondition(value,true,{id:'alcohol',amount:'3000'});
  split.items.at(-1).exempt=['b'];split=syncSplitTotal(split);
  validateExpenseDraft(split,order);
  assert.equal(split.amount,'13001');
  assert.deepEqual(allocations(normalizeExpense(split),order),{a:8001,b:5000,c:0});
  assert.equal(setAlcoholCondition(split,false).items[0].amount,'10001');
});

test('외화 메뉴 가격은 현지 통화로 합산하고 원화 반올림 후에도 전체 합계를 보존한다',()=>{
  const value=draft();value.items[0].foreignAmount='1.01';value.items[1].foreignAmount='2.02';
  const payment={currency:'USD',minorAmount:303,rate:'1350.1',rateDate:'2026-12-01'};
  assert.equal(foreignMenuTotal(value,'USD'),303);
  const converted=foreignMenuDraft(value,payment);
  validateExpenseDraft(converted,order);
  const saved=normalizeExpense(converted);
  assert.equal(saved.amount,4091);assert.equal(saved.items.reduce((sum,item)=>sum+item.amount,0),4091);
  assert.equal(Object.values(allocations(saved,order)).reduce((sum,value)=>sum+value,0),4091);
  const reopened=seedForeignMenuDraft(JSON.parse(JSON.stringify(saved)),'USD');
  assert.equal(reopened.items[0].foreignAmount,'1.01');
  assert.deepEqual(normalizeExpense(foreignMenuDraft(reopened,payment)),saved);
  assert.equal(applyTravelTotal(reopened,'9999').items[0].amount,saved.items[0].amount);
  assert.throws(()=>foreignMenuDraft(value,{...payment,minorAmount:304}),/합계를/);
  assert.throws(()=>foreignMenuDraft({...value,items:[{...value.items[0],foreignAmount:'0'},value.items[1]]},payment),/0보다/);
});

test('외화 메뉴와 별도 술값은 재조회 후 가격과 제외 멤버를 유지한다',()=>{
  const value={...draft(),category:'drinks',alcoholSplit:true,items:[
    {...draft().items[0],foreignAmount:'1.01'},
    {id:'alcohol',name:'술값',mode:'equal',foreignAmount:'2.02',people:['a','b'],exempt:['b'],shares:{}}
  ]};
  const payment={currency:'USD',minorAmount:303,rate:'1350.1',rateDate:'2026-12-01'};
  const converted=foreignMenuDraft(value,payment);validateExpenseDraft(converted,order);
  const saved=normalizeExpense(converted),reopened=seedForeignMenuDraft(saved,'USD');
  assert.equal(reopened.items[1].foreignAmount,'2.02');
  assert.deepEqual(allocations(saved,order),{a:3409,b:682,c:0});
  assert.deepEqual(normalizeExpense(foreignMenuDraft(reopened,payment)),saved);
});
