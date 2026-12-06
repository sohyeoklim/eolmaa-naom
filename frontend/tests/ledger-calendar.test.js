const test=require('node:test');
const assert=require('node:assert/strict');
const {ledgerCalendar,compactCalendarAmount}=require('../src/features/ledger/utils/ledger-calendar');
const {integratedLedger}=require('../src/features/ledger/utils/integrated-ledger');

test('달력은 윤년과 일요일 시작·6주 월을 실제 날짜로 배치한다',()=>{
  const leap=ledgerCalendar('2024-02',[]);
  assert.equal(leap.length,35);assert.deepEqual(leap.slice(0,4),[null,null,null,null]);
  assert.equal(leap.filter(Boolean).at(-1).date,'2024-02-29');
  assert.equal(ledgerCalendar('1900-02',[]).filter(Boolean).length,28);
  const six=ledgerCalendar('2026-08',[]);assert.equal(six.length,42);assert.equal(six[6].date,'2026-08-01');
  assert.equal(ledgerCalendar('2026-11',[])[0].date,'2026-11-01');
  assert.throws(()=>ledgerCalendar('2026-13',[]));
});

test('일별 소비는 개인 지출과 모임 내 부담금만 합산하고 정산 입금과 수입을 분리한다',()=>{
  const people=[{id:'self:me'},...['b','c','d'].map(id=>({id}))];
  const event={id:'trip',name:'모임',people,expenses:[{id:'meal',name:'식사',date:'2026-12-01',amount:120000,category:'meal',payer:'self:me',items:[{mode:'equal',amount:120000,people:people.map(p=>p.id)}]}],payments:['b','c','d'].map(id=>({id,from:id,to:'self:me',amount:30000,at:'2026-12-02T00:00:00Z'}))};
  const personal=[{id:'coffee',kind:'expense',amount:5000,category:'cafe',date:'2026-12-01',title:'커피'},{id:'salary',kind:'income',amount:2000000,category:'salary',date:'2026-12-02',title:'월급'}];
  const integrated=integratedLedger(personal,[event],'me','2026-12','2026-12-05');
  const days=ledgerCalendar('2026-12',integrated.entries).filter(Boolean);
  assert.equal(days[0].expense,35000n);assert.equal(days[0].count,2);
  assert.equal(days[1].income,2000000n);assert.equal(days[1].expense,0n);assert.equal(days[1].count,1);
  assert.equal(days.reduce((sum,day)=>sum+day.expense,0n),integrated.expense);
  assert.equal(days.reduce((sum,day)=>sum+day.income,0n),integrated.income);
  const changed=integratedLedger(personal,[{...event,expenses:[]}],'me','2026-12','2026-12-05');
  assert.equal(ledgerCalendar('2026-12',changed.entries).find(day=>day?.day===1).expense,5000n);
});

test('일별 합계의 정수 정밀도를 보존하며 범위 밖 날짜는 포함하지 않는다',()=>{
  const entries=[...Array.from({length:3},()=>({date:'2026-12-01',kind:'expense',amount:Number.MAX_SAFE_INTEGER})),{date:'2026-11-30',kind:'expense',amount:10},{date:'2026-12-32',kind:'expense',amount:10},{date:'2026-12-02',kind:'expense',amount:0}];
  const days=ledgerCalendar('2026-12',entries).filter(Boolean);
  assert.equal(days[0].expense,BigInt(Number.MAX_SAFE_INTEGER)*3n);assert.equal(days[1].count,1);
  assert.throws(()=>ledgerCalendar('2026-12',[{date:'2026-12-01',kind:'expense',amount:1.5}]));
  for(const [amount,label] of [[0n,'0'],[9999n,'9,999'],[10000n,'1만'],[35000n,'3.5만'],[100000000n,'1억'],[1234567890123n,'1.2조']])assert.equal(compactCalendarAmount(amount),label);
});
