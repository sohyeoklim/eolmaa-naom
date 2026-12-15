const test=require('node:test'),assert=require('node:assert/strict');
const {settle,settleEvent,settlementMethod}=require('../src/features/settlement/utils/settlement');
const {recordTransfer,voidTransfer,finalizeSettlement}=require('../src/features/settlement/utils/payment-records');
const {closeEvent}=require('../src/features/group/utils/event-draft');
const {personalEventAmounts,personalSettlementSummary}=require('../src/features/settlement/utils/personal-settlement');
const {friendBalance}=require('../src/features/friend/utils/member-friends');
const {createAccountStore}=require('../src/features/account/utils/account-store');
const fixture=require('../../docs/testing/settlement-cases.json');
const offsetCase=require('../../docs/testing/payer-offset-case.json');
const {settlementReceipt}=require('../src/features/settlement/utils/settlement-receipt');
const copy=value=>JSON.parse(JSON.stringify(value));
const event=patch=>({...copy(fixture.event),...patch});

test('다른 결제자가 받을 1,800원을 그 결제자의 보낼 돈에서 차감하며 자기 몫 2,000원을 중복 청구하지 않는다',()=>{
 const model=copy(offsetCase.event),before=copy(model),result=settleEvent(model);
 assert.deepEqual(result.totals,offsetCase.totals);assert.deepEqual(result.transfers,offsetCase.netTransfers);
 const direct=settle(model.people,model.expenses,[],'legacy');
 assert.deepEqual(direct.transfers,offsetCase.directTransfers);assert.deepEqual(direct.totals,result.totals);
 // B owes A 3,300 + 7,600, and C owes B 1,800. Netting reduces B's
 // payment by 1,800 while preserving everyone's final out-of-pocket cost.
 assert.equal(3300+7600-1800,result.transfers.find(t=>t.from==='b').amount);
 const payer=settlementReceipt(model,'b'),participant=settlementReceipt(model,'c');
 assert.equal(payer.paid,3800n);assert.equal(payer.owed,12900n);assert.equal(payer.payable,9100);
 assert.equal(payer.owedRows.find(row=>row.id==='burger-b').amount,2000);
 assert.equal(payer.paidRows.find(row=>row.id==='burger-b').amount,3800);
 assert.equal(participant.owed,25700n);assert.equal(participant.payable,25700);
 for(const person of model.people){
  const receive=result.transfers.filter(t=>t.to===person.id).reduce((sum,t)=>sum+t.amount,0);
  const pay=result.transfers.filter(t=>t.from===person.id).reduce((sum,t)=>sum+t.amount,0);
  assert.equal(result.totals[person.id].paid+pay-receive,result.totals[person.id].owed);
 }
 assert.deepEqual(model,before);
});

test('생성일로 방식을 결정하지 않고 미입금 과거 모임은 net, 명시 방식·기존 입금·취소 이력은 보존한다',()=>{
 const original=copy(offsetCase.event);
 assert.equal(settlementMethod(original),'net');assert.deepEqual(settleEvent(original).transfers,offsetCase.netTransfers);
 const explicit={...original,settlementMethod:'legacy'};
 assert.equal(settlementMethod(explicit),'legacy');assert.deepEqual(settleEvent(explicit).transfers,offsetCase.directTransfers);
 const paid={id:'old',from:'c',to:'b',amount:1800};
 const historical={...original,payments:[paid]};
 assert.equal(settlementMethod(historical),'legacy');
 assert.deepEqual(settleEvent(historical).transfers,[{from:'b',to:'a',amount:10900},{from:'c',to:'a',amount:23900}]);
 assert.equal(settlementMethod({...original,payments:[{...paid,voided:true}]}),'legacy');
 assert.equal(settlementMethod({...original,revisions:[{payments:[paid]}]}),'legacy');
 let closed={...original,closed:true};
 for(const [index,transfer] of [...offsetCase.netTransfers].reverse().entries())closed=recordTransfer(closed,transfer,`offset-${index}`,'2026-12-11');
 assert.deepEqual(settleEvent(closed).transfers,[]);
 assert.ok(Object.values(settleEvent(closed).totals).every(total=>total.balance===0));
});

for(const sample of fixture.cases)test(`공통 서버 대조 사례: ${sample.name}`,()=>{
 const model=event(sample.patch),before=copy(model);
 assert.equal(settlementMethod(model),sample.method);
 assert.deepEqual(settleEvent(model).transfers,sample.transfers);
 assert.deepEqual(model,before);
});

test('3건 35,000원의 송금을 2건 25,000원으로 줄이고 받을 사람의 중간 송금을 없앤다',()=>{
 const model=event(),old=settle(model.people,model.expenses).transfers,next=settleEvent(model);
 assert.equal(old.length,3);assert.equal(old.reduce((sum,t)=>sum+t.amount,0),35000);
 assert.equal(next.transfers.length,2);assert.equal(next.transfers.reduce((sum,t)=>sum+t.amount,0),25000);
 assert.ok(next.transfers.every(t=>next.totals[t.from].balance<0&&next.totals[t.to].balance>0));
 assert.equal(next.totals.a.balance,15000);
});

test('종료·입금 확인·취소·재확인·정산 완료를 저장·재조회하고 실패하면 기록을 보존한다',async()=>{
 let db,revision=0,remote={friends:[],groups:[],events:[event()]},fail=false;
 const store=createAccountStore({request:async body=>{
  if(!body)return {revision,data:copy(remote)};
  if(fail)throw Error('offline');assert.equal(body.expectedRevision,revision);remote=copy(body.data);return {revision:++revision};
 },onData:value=>{db=value;},onError(){},onSaving(){}});
 await store.load();
 const change=fn=>store.commit(data=>({...data,events:[fn(data.events[0])]}));
 await change(value=>closeEvent(value,'revision','now'));
 assert.equal(db.events[0].settlementMethod,'net');
 const [first,second]=settleEvent(db.events[0]).transfers;
 assert.throws(()=>finalizeSettlement(db.events[0]),/남은 입금/);
 fail=true;await assert.rejects(change(value=>recordTransfer(value,second,'second','now')),/offline/);
 assert.equal(db.events[0].payments.length,0);fail=false;
 await change(value=>recordTransfer(value,second,'second','now'));await store.load();
 assert.deepEqual(settleEvent(db.events[0]).transfers,[first]);
 await change(value=>voidTransfer(value,'second','cancelled'));
 assert.equal(db.events[0].payments[0].voided,true);
 assert.equal(settleEvent(db.events[0]).transfers.length,2);
 await change(value=>recordTransfer(value,second,'again','later'));
 await change(value=>recordTransfer(value,first,'first','later'));
 await change(finalizeSettlement);await store.load();
 assert.equal(db.events[0].settlementFinalized,true);assert.deepEqual(settleEvent(db.events[0]).transfers,[]);
 assert.equal(db.events[0].payments.length,3);assert.equal(db.events[0].payments[0].voided,true);
 assert.equal(recordTransfer(db.events[0],first,'duplicate','later'),null);
 assert.equal(voidTransfer(db.events[0],'first','later'),null);store.dispose();
});

test('같은 금액끼리 먼저 연결하고 어떤 순서로 입금 확인해도 다른 송금 경로를 유지한다',()=>{
 const ids=['a','b','c','d','e'];
 const model={people:ids.map(id=>({id})),settlementMethod:'net',closed:true,payments:[],expenses:[
  {payer:'d',amount:8,items:[{amount:8,people:['a']}]},
  {payer:'e',amount:5,items:[{amount:5,people:['b']}]},
  {payer:'e',amount:5,items:[{amount:5,people:['c']}]},
 ]};
 const transfers=settleEvent(model).transfers;assert.equal(transfers.length,3);
 for(const first of transfers){
  const saved=recordTransfer(model,first,'paid','now');
  assert.deepEqual(settleEvent(saved).transfers,transfers.filter(t=>t!==first));
 }
});

test('다양한 3인 지출에서 원 단위 잔액을 보존하고 모든 입금 확인 뒤 0원이 된다',()=>{
 const people=['a','b','c'].map(id=>({id}));
 for(let first=0;first<=5;first++)for(let second=0;second<=5;second++)for(let third=0;third<=5;third++){
  const costs=[first,second,third];
  let model={people,closed:true,payments:[],settlementMethod:'net',expenses:costs.flatMap((amount,i)=>amount?[{payer:people[i].id,amount,items:[{amount,people:['a','b','c']}]}]:[])};
  const result=settleEvent(model),legacy=settle(people,model.expenses);
  assert.deepEqual(result.totals,legacy.totals);assert.ok(result.transfers.length<=2);
  assert.ok(result.transfers.every(t=>t.amount>0&&result.totals[t.from].balance<0&&result.totals[t.to].balance>0));
  for(const [i,transfer] of [...result.transfers].reverse().entries())model=recordTransfer(model,transfer,`payment-${i}`,'now');
  assert.deepEqual(settleEvent(model).transfers,[]);
  assert.ok(Object.values(settleEvent(model).totals).every(value=>value.balance===0));
 }
 for(const method of [null,'unknown',1])assert.throws(()=>settleEvent(event({settlementMethod:method})),/정산 방식/);
});

test('현재 계정의 홈·친구 정산은 다른 사람의 송금과 미연결 모임을 합산하지 않는다',()=>{
 const model=event(),other=event({id:'other',people:fixture.event.people.map(p=>({...p,userId:undefined}))});
 const total=personalSettlementSummary([model,other],'viewer');
 assert.equal(total.receivable,15000n);assert.equal(total.payable,0n);assert.equal(total.missingGroups.length,1);
 assert.equal(personalEventAmounts(model,'viewer','b').payable,0n);
 const pair=friendBalance([{event:model,memberId:'c'},{event:other,memberId:'c'}],'viewer');
 assert.equal(pair.receivable,15000n);assert.equal(pair.payable,0n);assert.equal(pair.missingGroups.length,1);
 const completed=personalSettlementSummary([event({settlementFinalized:true})],'viewer');assert.equal(completed.receivable,0n);
 const duplicate=personalSettlementSummary([event({sharing:{id:'s',memberId:'a'}}),event({id:'shared:s',sharing:{id:'s',memberId:'a'}})],'viewer');
 assert.equal(duplicate.receivable,15000n);
});
