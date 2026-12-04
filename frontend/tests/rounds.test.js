const test=require('node:test');
const assert=require('node:assert/strict');
const {expenseMemberIds,enableRounds,addRound,deleteRound,nextRoundName,changeMember,segmentItems,validateExpenseRound}=require('../src/features/group/utils/rounds');
const {activeParticipantIds}=require('../src/features/group/utils/event-draft');
const {normalizeExpense,syncSplitTotal,splitExpenseTotal}=require('../src/features/expense/utils/expense-draft');
const {allocations,settle}=require('../src/features/settlement/utils/settlement');
const people=['a','b','c','d','e'].map(id=>({id,name:id.toUpperCase()}));
const base=()=>({people,expenses:[],payments:[],closed:false});
const options=(id,members)=>({id,segmentId:`${id}-start`,name:id,memberIds:members});
const enable=(event=base())=>enableRounds(event,options('dinner',['a','b','c']),'now');
const receipt=(id,payer,amount,members,roundId)=>({id,name:id,date:'2026-12-01',payer,amount,roundId,items:[{mode:'equal',amount,people:members}]});
const join=(event,id='d')=>changeMember(event,{id:`join-${id}`,type:'join',memberId:id},'later');

test('일정은 선택 기능이며 기존 지출·중간정산의 계산과 원본을 보존한다',()=>{
  const event={...base(),expenses:[receipt('old','a',125000,people.map(p=>p.id))],payments:[{id:'paid',from:'b',to:'a',amount:25000}]};
  const original=JSON.stringify(event),before=settle(event.people,event.expenses,event.payments);
  assert.equal(event.rounds,undefined);assert.deepEqual(expenseMemberIds(event),people.map(p=>p.id));
  const next=enable(event);
  assert.equal(next.expenses[0].roundId,'dinner');
  assert.deepEqual(next.expenses[0].items,event.expenses[0].items);
  assert.deepEqual(next.payments,event.payments);
  assert.deepEqual(settle(next.people,next.expenses,next.payments),before);
  assert.equal(JSON.stringify(event),original);
  assert.equal(next.roundTemplate,undefined);
  assert.deepEqual(next.rounds[0].memberIds,people.map(p=>p.id));
});
test('멤버 추가는 새 지출 기본값만 바꾸고 기존 분배를 보존한다',()=>{
  let event=enable({...base(),expenses:[receipt('old','a',90000,['a','b','c'])]});
  const original=JSON.stringify(event.expenses);
  event=join(event);assert.deepEqual(activeParticipantIds(event),['a','b','c','d']);
  assert.deepEqual(expenseMemberIds(event,'dinner','dinner-start'),['a','b','c']);
  assert.equal(JSON.stringify(event.expenses),original);
  assert.throws(()=>join(event,'a'),/이미 함께/);
});
test('차수에서 제외해도 전역 참여 종료를 만들지 않고 다음 차수에서 다시 선택한다',()=>{
  let event=join(enable());
  const before=JSON.stringify(event.rounds[0]);
  event=addRound(event,options('karaoke',['a','c','d']),'next');
  assert.equal(event.activeRoundId,'karaoke');assert.equal(event.inactive,undefined);
  assert.equal(event.rounds[1].segments[0].leftBeforeStart,undefined);
  assert.equal(JSON.stringify(event.rounds[0]),before);
  assert.deepEqual(expenseMemberIds(event),['a','c','d']);
  event=addRound(event,options('next',['a','b','c','d']),'next');
  assert.deepEqual(expenseMemberIds(event),['a','b','c','d']);
});
test('여기까지 참여 조작은 거부하고 지출별 제외는 다른 지출과 기본 멤버에 영향을 주지 않는다',()=>{
  const event=enable(),before=JSON.stringify(event);
  assert.throws(()=>changeMember(event,{id:'leave',type:'leave',memberId:'b'},'later'),/함께 나눌 멤버/);
  const bill=receipt('only-ac','a',60000,['a','c'],'dinner');
  assert.deepEqual(allocations(bill,people.map(p=>p.id)),{a:30000,b:0,c:30000,d:0,e:0});
  assert.deepEqual(expenseMemberIds(event),['a','b','c']);assert.equal(JSON.stringify(event),before);
});
test('예전 참여 종료 데이터와 저장된 구간은 보존하되 다음 차수 선택을 제한하지 않는다',()=>{
  let event=enable();
  event={...event,inactive:['b'],memberHistory:[{id:'old-leave',type:'leave',memberId:'b'}],expenses:[receipt('old','a',60000,['a','c'],'dinner')]};
  const before=JSON.stringify(event);
  const next=addRound(event,options('second',['a','b','c']),'later');
  assert.deepEqual(expenseMemberIds(next),['a','b','c']);assert.deepEqual(next.expenses,event.expenses);
  assert.deepEqual(next.memberHistory,event.memberHistory);assert.equal(JSON.stringify(event),before);
});
test('여러 일정의 부담은 각 일정 멤버에게만 배분한다',()=>{
  let event=enable();event.expenses.push(receipt('first','a',90000,['a','b','c'],'dinner'));
  event=addRound(event,options('second',['a','b','c','d']),'next');
  event.expenses.push(receipt('second-bill','c',120000,expenseMemberIds(event),'second'));
  event=addRound(event,options('third',['a','c','d']),'next');
  event.expenses.push(receipt('third-bill','a',60000,expenseMemberIds(event),'third'));
  const totals=settle(event.people,event.expenses,event.payments).totals;
  assert.deepEqual(['a','b','c','d'].map(id=>totals[id].owed),[80000,60000,80000,50000]);
});
test('한 영수증의 합류 전 9만원·합류 후 3만원은 ABC 37500원 D 7500원',()=>{
  const event=join(enable());let n=0;
  const items=segmentItems(event,'dinner',()=>`item-${n++}`);
  items[0].amount='90000';items[1].amount='30000';
  const draft=syncSplitTotal({id:'one',name:'저녁',payer:'a',roundId:'dinner',splitMode:'segments',amount:'',items});
  assert.equal(draft.amount,'120000');assert.equal(splitExpenseTotal(draft),120000);
  const saved=normalizeExpense(draft);validateExpenseRound(event,saved);
  const shares=allocations(saved,people.map(p=>p.id));
  assert.deepEqual(shares,{a:37500,b:37500,c:37500,d:7500,e:0});
  assert.equal(saved.splitMode,'segments');assert.equal(saved.items[1].segmentId,'join-d');
  assert.deepEqual(allocations(JSON.parse(JSON.stringify(saved)),people.map(p=>p.id)),shares);
  assert.equal(syncSplitTotal({...draft,amount:'130000'},true).amount,'130000');
  assert.ok(Number.isNaN(splitExpenseTotal({...draft,items:[{amount:'-1'}]})));
});
test('차수 추가 후에도 중간정산은 한번만 차감하며 새 결제자 C에게 보낸다',()=>{
  const ids=people.map(p=>p.id);
  let event=enableRounds({...base(),expenses:[receipt('old','a',125000,ids)],payments:[{id:'paid',from:'b',to:'a',amount:25000}]},options('first',ids),'now');
  event=addRound(event,options('second',ids),'later');
  event.expenses.push(receipt('new','c',125000,ids,'second'));
  const transfers=settle(event.people,event.expenses,event.payments).transfers;
  assert.deepEqual(transfers.filter(t=>t.from==='b'),[{from:'b',to:'c',amount:25000}]);
  assert.equal(event.payments.length,1);
});
test('종료·잘못된 차수·외부 멤버·빈 차수와 중복 ID는 거부한다',()=>{
  const event=enable();
  assert.throws(()=>enableRounds({...base(),closed:true},options('first',['a']),'now'),/종료/);
  assert.throws(()=>enable(event),/이미/);
  assert.throws(()=>addRound(event,options('dinner',['a']),'now'),/다시 확인/);
  assert.throws(()=>addRound(event,options('next',[]),'now'),/한 명/);
  assert.throws(()=>addRound(event,options('next',['outsider']),'now'),/다시 확인/);
  assert.throws(()=>validateExpenseRound(event,{roundId:'foreign'}),/일정/);
  assert.throws(()=>validateExpenseRound(event,{}),/일정/);
  assert.throws(()=>changeMember({...event,closed:true},{type:'leave',memberId:'a'},'now'),/종료/);
});
test('템플릿 없이 1차부터 기본 이름을 정하고 중간 차수 삭제 후에도 이름을 중복하지 않는다',()=>{
  assert.equal(nextRoundName(base()),'1차');
  let event=enableRounds(base(),{id:'first',segmentId:'s1',memberIds:['a','b']},'now');
  assert.equal(event.rounds[0].name,'1차');
  event=addRound(event,{id:'second',segmentId:'s2',memberIds:['a','b']},'later');
  event=addRound(event,{id:'third',segmentId:'s3',memberIds:['a','b']},'later');
  assert.deepEqual(event.rounds.map(round=>round.name),['1차','2차','3차']);
  event=deleteRound(event,'second');
  assert.equal(event.activeRoundId,'third');assert.equal(nextRoundName(event),'4차');
  event=deleteRound(event,'third');
  assert.equal(event.activeRoundId,'first');assert.equal(nextRoundName(event),'2차');
  assert.equal(nextRoundName({...event,roundTemplate:'custom'}),'2차');
});
test('빈 차수 삭제는 기존 지출·중간정산·합류 이력과 원본을 보존한다',()=>{
  let event=enable({...base(),expenses:[receipt('old','a',125000,people.map(p=>p.id))],payments:[{id:'paid',from:'b',to:'a',amount:25000}]});
  event=addRound(event,options('second',['a','b','c']),'later');
  event=join(event);
  const before=JSON.stringify(event),beforeSettlement=settle(event.people,event.expenses,event.payments);
  const next=deleteRound(event,'second');
  assert.deepEqual(next.rounds,[event.rounds[0]]);assert.equal(next.activeRoundId,'dinner');
  for(const field of ['people','expenses','payments','memberHistory'])assert.deepEqual(next[field],event[field]);
  assert.deepEqual(settle(next.people,next.expenses,next.payments),beforeSettlement);
  assert.equal(JSON.stringify(event),before);
  assert.deepEqual(expenseMemberIds(next),['a','b','c']);
});
test('지출이 있는 차수·없는 ID·종료된 모임의 차수 삭제를 거부한다',()=>{
  const event=enable({...base(),expenses:[receipt('old','a',60000,['a','b'],'dinner')]});
  const before=JSON.stringify(event);
  assert.throws(()=>deleteRound(event,'dinner'),/지출이 있는 차수/);
  assert.throws(()=>deleteRound(event,'unknown'),/찾을 수 없어요/);
  assert.throws(()=>deleteRound({...enable(),closed:true},'dinner'),/종료/);
  assert.equal(JSON.stringify(event),before);
});
test('마지막 빈 차수 삭제 후 일반 모임으로 복귀하고 다시 1차부터 시작한다',()=>{
  const event={...join(enable()),roundTemplate:'drinking'};
  const before=JSON.stringify(event),next=deleteRound(event,'dinner');
  for(const field of ['rounds','activeRoundId','roundTemplate'])assert.equal(Object.hasOwn(next,field),false);
  for(const field of ['people','expenses','payments','memberHistory'])assert.deepEqual(next[field],event[field]);
  assert.equal(JSON.stringify(event),before);
  assert.deepEqual(expenseMemberIds(next),people.map(p=>p.id));
  assert.equal(nextRoundName(next),'1차');
  validateExpenseRound(next,{});
  const restarted=enableRounds(next,{id:'new',segmentId:'new-start',memberIds:['a','b']},'later');
  assert.equal(restarted.rounds[0].name,'1차');
});
test('삭제된 차수로 열려 있던 지출을 저장해 고아 지출이 생기는 것을 막는다',()=>{
  const event=addRound(enable(),options('second',['a','b']),'later');
  const draft=receipt('new','a',30000,['a','b'],'second');
  validateExpenseRound(event,draft);
  const next=deleteRound(event,'second');
  assert.throws(()=>validateExpenseRound(next,draft),/일정/);
  const plain=deleteRound(next,'dinner');
  assert.throws(()=>validateExpenseRound(plain,draft),/일정/);
  validateExpenseRound(plain,receipt('normal','a',30000,['a','b']));
});
