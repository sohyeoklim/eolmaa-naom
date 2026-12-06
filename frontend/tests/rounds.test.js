const test=require('node:test'),assert=require('node:assert/strict');
const {getRound,changeMember,validateExpenseRound}=require('../src/features/group/utils/rounds');
const {createExpenseDraft,normalizeExpense,syncSplitTotal,splitExpenseTotal}=require('../src/features/expense/utils/expense-draft');
const {allocations,settle}=require('../src/features/settlement/utils/settlement');
const people=['a','b','c','d','e'].map(id=>({id,name:id.toUpperCase()}));
const receipt=(id,payer,amount,members,roundId)=>({id,name:id,date:'2026-12-01',payer,amount,roundId,items:[{mode:'equal',amount,people:members}]});
const round=(id,members)=>({id,name:id,memberIds:members,segments:[{id:`${id}-start`,label:'시작부터',memberIds:members,at:'old',reason:'start'}]});
const legacy=()=>({people,expenses:[],payments:[],closed:false,rounds:[round('dinner',['a','b','c'])],activeRoundId:'dinner'});

test('과거 차수·참여 종료 기록을 조회해도 원본과 기존 정산 금액을 바꾸지 않는다',()=>{
 const event={...legacy(),inactive:['b'],memberHistory:[{id:'old-leave',type:'leave',memberId:'b'}],expenses:[receipt('meal','a',90000,['a','b','c'],'dinner')],payments:[{id:'paid',from:'b',to:'a',amount:10000}]};
 const before=JSON.stringify(event),result=settle(event.people,event.expenses,event.payments);
 assert.equal(getRound(event).id,'dinner');validateExpenseRound(event,event.expenses[0]);
 assert.deepEqual(settle(event.people,event.expenses,event.payments),result);assert.equal(JSON.stringify(event),before);
});
test('과거 차수가 있어도 새 지출의 기본 부담자는 모임 전체 멤버다',()=>{
 const event=legacy(),before=JSON.stringify(event);
 const draft=createExpenseDraft(event,null,{id:'new',itemId:'item',date:'2026-12-04'});
 assert.deepEqual(draft.items[0].people,people.map(person=>person.id));
 assert.equal(draft.roundId,'dinner');assert.equal(JSON.stringify(event),before);
});
test('멤버 추가는 과거 구간과 지출·입금 기록을 보존한다',()=>{
 const event={...legacy(),expenses:[receipt('old','a',90000,['a','b','c'],'dinner')],payments:[{id:'paid',from:'b',to:'a',amount:10000}]};
 const before=JSON.stringify(event),result=settle(event.people,event.expenses,event.payments);
 const next=changeMember(event,{id:'join-d',type:'join',memberId:'d'},'later');
 assert.deepEqual(next.rounds[0].segments[0],event.rounds[0].segments[0]);assert.deepEqual(next.rounds[0].segments.at(-1).memberIds,['a','b','c','d']);
 assert.equal(next.expenses,event.expenses);assert.equal(next.payments,event.payments);assert.deepEqual(settle(next.people,next.expenses,next.payments),result);assert.equal(JSON.stringify(event),before);
 assert.throws(()=>changeMember(next,{id:'duplicate',type:'join',memberId:'a'},'later'),/이미 함께/);
});
test('기존 구간별 직접 입력 지출을 다시 저장해도 사람별 부담액을 보존한다',()=>{
 const event=legacy();
 const items=[{id:'before',segmentId:'dinner-start',name:'합류 전',mode:'equal',amount:'90000',people:['a','b','c'],shares:{}},{id:'after',segmentId:'join-d',name:'합류 후',mode:'equal',amount:'30000',people:['a','b','c','d'],shares:{}}];
 const draft=syncSplitTotal({id:'one',name:'저녁',payer:'a',roundId:'dinner',splitMode:'segments',amount:'',items});
 assert.equal(draft.amount,'120000');assert.equal(splitExpenseTotal(draft),120000);
 const saved=normalizeExpense(draft);validateExpenseRound(event,saved);
 assert.deepEqual(allocations(saved,people.map(person=>person.id)),{a:37500,b:37500,c:37500,d:7500,e:0});
 assert.equal(saved.splitMode,'segments');assert.equal(saved.items[1].segmentId,'join-d');
});
test('과거 여러 차수의 지출과 중간정산은 각각 한 번만 계산한다',()=>{
 const ids=people.map(person=>person.id),event={...legacy(),rounds:[round('first',ids),round('second',ids)],activeRoundId:'second',expenses:[receipt('old','a',125000,ids,'first'),receipt('new','c',125000,ids,'second')],payments:[{id:'paid',from:'b',to:'a',amount:25000}]};
 for(const expense of event.expenses)validateExpenseRound(event,expense);
 assert.deepEqual(settle(event.people,event.expenses,event.payments).transfers.filter(transfer=>transfer.from==='b'),[{from:'b',to:'c',amount:25000}]);
});
test('과거 차수의 잘못된 연결·종료 모임 변경·폐기된 참여 종료 조작을 거부한다',()=>{
 const event=legacy();
 assert.throws(()=>validateExpenseRound(event,{roundId:'missing'}),/일정/);assert.throws(()=>validateExpenseRound(event,{}),/일정/);
 assert.throws(()=>validateExpenseRound({people,expenses:[],payments:[]},{roundId:'missing'}),/일정/);
 assert.throws(()=>changeMember({...event,closed:true},{id:'new',type:'join',memberId:'d'},'now'),/종료/);
 assert.throws(()=>changeMember(event,{id:'leave',type:'leave',memberId:'b'},'now'),/함께 나눌 멤버/);
 validateExpenseRound({people,expenses:[],payments:[]},{});
});
