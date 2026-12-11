const test=require('node:test');
const assert=require('node:assert/strict');
const {settlementReceipt}=require('../src/features/settlement/utils/settlement-receipt');
const {settle}=require('../src/features/settlement/utils/settlement');
const people=[{id:'a',name:'나'},{id:'b',name:'민수'}];
const expense=(id,name,amount,payer,ids=['a','b'])=>({id,name,amount,payer,date:'2026-12-05',items:[{mode:'equal',amount,people:ids}]});
const event=(changes={})=>({id:'g',people,expenses:[expense('dinner','저녁',46000,'b'),expense('cafe','카페',30000,'a')],payments:[],closed:true,...changes});

test('계산서는 내 몫과 내가 결제한 전체 금액을 구별하고 실제 남은 송금과 일치한다',()=>{
  const original=event(),before=JSON.stringify(original),receipt=settlementReceipt(original,'a');
  assert.equal(receipt.totalExpense,76000n);assert.equal(receipt.owed,38000n);assert.equal(receipt.paid,30000n);
  assert.deepEqual(receipt.owedRows.map(row=>[row.name,row.amount,row.payer]),[['저녁',23000,'민수'],['카페',15000,'나']]);
  assert.deepEqual(receipt.paidRows.map(row=>[row.id,row.amount]),[['cafe',30000]]);
  assert.equal(receipt.balance,-8000n);assert.equal(receipt.payable,8000);assert.equal(receipt.receivable,0);
  assert.deepEqual(receipt.transfers,[{from:'a',to:'b',amount:8000}]);
  assert.equal(JSON.stringify(original),before);
  const other=settlementReceipt(original,'b');assert.equal(other.balance,8000n);assert.equal(other.receivable,8000);
});

test('중간정산으로 보낸 금액은 더하고 받은 금액은 빼며 취소한 입금 확인은 제외한다',()=>{
  const original=event({payments:[{from:'a',to:'b',amount:5000,kind:'interim'},{from:'a',to:'b',amount:2000,voided:true}]});
  const sender=settlementReceipt(original,'a'),receiver=settlementReceipt(original,'b');
  assert.equal(sender.sent,5000n);assert.equal(sender.balance,-3000n);assert.equal(sender.payable,3000);
  assert.equal(receiver.received,5000n);assert.equal(receiver.balance,3000n);assert.equal(receiver.receivable,3000);
  const complete=settlementReceipt(event({payments:[{from:'a',to:'b',amount:8000}]}),'a');
  assert.equal(complete.balance,0n);assert.deepEqual(complete.transfers,[]);
});

test('순잔액으로 송금 경로를 대체하지 않고 받을 돈과 보낼 돈을 각각 보존한다',()=>{
  const original=event({settlementMethod:'legacy',people:[...people,{id:'c',name:'지연'}],expenses:[expense('dinner','저녁',69000,'b',['a','b','c']),expense('cafe','카페',45000,'a',['a','b','c'])]});
  const receipt=settlementReceipt(original,'a');
  assert.equal(receipt.balance,7000n);assert.equal(receipt.receivable,15000);assert.equal(receipt.payable,8000);
  assert.deepEqual(receipt.transfers,[{from:'a',to:'b',amount:8000},{from:'c',to:'a',amount:15000}]);
  assert.equal(BigInt(receipt.receivable)-BigInt(receipt.payable),receipt.balance);
});

test('내 몫 없는 대신 결제와 내가 살게를 구분하고 오래된 sponsored 기록도 표시한다',()=>{
  const onlyOthers=event({people:[...people,{id:'c'}],expenses:[expense('taxi','택시',90000,'a',['b','c'])]});
  const receipt=settlementReceipt(onlyOthers,'a');
  assert.equal(receipt.owedRows.length,0);assert.equal(receipt.paidRows[0].amount,90000);assert.equal(receipt.receivable,90000);
  const sponsored=event({expenses:[{id:'gift',name:'커피 내가 살게',date:'2026-12-05',amount:10000,payer:'a',sponsored:true}]});
  const payer=settlementReceipt(sponsored,'a');assert.equal(payer.owed,10000n);assert.equal(payer.paid,10000n);assert.equal(payer.balance,0n);
  assert.match(payer.owedRows[0].details[0],/전액 부담/);
  assert.equal(settlementReceipt(sponsored,'b').owedRows.length,0);
});

test('균등 분담의 1원 차이·비율·직접 입력·비용 제외를 기존 분배와 같은 금액으로 설명한다',()=>{
  const ratio={id:'ratio',name:'숙박',date:'2026-12-05',payer:'b',amount:10000,items:[{mode:'ratio',amount:10000,people:['a','b'],ratios:{a:25,b:75}}]};
  const direct={id:'direct',name:'메뉴',date:'2026-12-05',payer:'a',amount:3000,items:[{mode:'direct',amount:3000,shares:{a:1000,b:2000}}]};
  // Dormant equal-split exemptions must not override direct/ratio allocations.
  ratio.items[0].exempt=['a'];direct.items[0].exempt=['a'];
  const exempt=expense('excluded','술값',20000,'b');exempt.items[0].exempt=['a'];
  const receipt=settlementReceipt(event({expenses:[expense('equal','식사',10001,'b'),ratio,direct,exempt]}),'a');
  assert.deepEqual(receipt.owedRows.map(row=>row.amount),[5001,2500,1000,0]);
  assert.match(receipt.owedRows[1].details[0],/25% 분담/);assert.match(receipt.owedRows[2].details[0],/직접 입력/);assert.match(receipt.owedRows[3].details[0],/비용 제외/);
  assert.equal(receipt.owed,8501n);
});

test('누적 송금이 안전 정수 범위를 넘어도 상쇄 결과와 원 단위 설명을 보존한다',()=>{
  const max=Number.MAX_SAFE_INTEGER;
  const payments=[{from:'a',to:'b',amount:max},{from:'a',to:'b',amount:max},{from:'b',to:'a',amount:max},{from:'b',to:'a',amount:max}];
  const receipt=settlementReceipt(event({expenses:[],payments}),'a');
  assert.equal(receipt.sent,BigInt(max)*2n);assert.equal(receipt.received,BigInt(max)*2n);assert.equal(receipt.balance,0n);
  assert.deepEqual(receipt.transfers,[]);
});

test('원본 수정·삭제·입금 취소 후 계산서를 다시 만들면 최신 결과가 반영된다',()=>{
  const original=event();const result=settle(original.people,original.expenses,original.payments);
  assert.equal(settlementReceipt(original,'a',result).payable,8000);
  assert.equal(settlementReceipt(event({expenses:[expense('dinner','저녁',46000,'b')]}),'a').payable,23000);
  assert.equal(settlementReceipt(event({expenses:[]}),'a').balance,0n);
  assert.throws(()=>settlementReceipt(original,'unknown'),/멤버/);
});
