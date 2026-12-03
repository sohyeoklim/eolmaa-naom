const test=require('node:test'),assert=require('node:assert/strict');
const {canDeleteEmptyGroup,removeEmptyGroup,removeExpense}=require('../src/features/group/utils/group-actions');
const {settle}=require('../src/features/settlement/utils/settlement');
const {createAccountStore}=require('../src/features/account/utils/account-store');
const expense={id:'meal',payer:'a',amount:10000,items:[{amount:10000,mode:'equal',people:['a','b']}]};
const event=()=>({id:'group',people:[{id:'a'},{id:'b'}],expenses:[expense],payments:[],revisions:[],closed:false});

test('지출 삭제는 해당 지출만 제거하고 입금과 다른 차수 기록을 유지하며 잔액을 다시 계산한다',()=>{
 const source={...event(),expenses:[expense,{...expense,id:'other',roundId:'round2'}],payments:[{id:'paid',from:'b',to:'a',amount:3000}],rounds:[{id:'round1'},{id:'round2'}]};
 const next=removeExpense(source,'meal');
 assert.equal(source.expenses.length,2);assert.deepEqual(next.expenses,[source.expenses[1]]);assert.equal(next.payments,source.payments);assert.equal(next.rounds,source.rounds);
 assert.equal(settle(next.people,next.expenses,next.payments).transfers[0].amount,2000);
 assert.throws(()=>removeExpense(next,'meal'),/이미 삭제/);
 for(const patch of [{closed:true},{settlementFinalized:true},{readOnly:true},{sharing:{role:'member'}},{id:'shared:group'}])assert.throws(()=>removeExpense({...source,...patch},'meal'));
});
test('빈 모임은 생성에 필요한 멤버와 차수 정보가 있어도 삭제하며 과거 금융 기록과 완료 잠금을 보호한다',()=>{
 const empty={...event(),expenses:[],rounds:[{id:'round1'}]};assert.equal(canDeleteEmptyGroup(empty),true);assert.equal(canDeleteEmptyGroup({...empty,closed:true}),true);
 for(const patch of [{expenses:[expense]},{payments:[{voided:true}]},{revisions:[{expenses:[expense],payments:[]}]},{revisions:[{expenses:[],payments:[{id:'old'}]}]},{settlementFinalized:true},{readOnly:true},{sharing:{role:'member'}}])assert.equal(canDeleteEmptyGroup({...empty,...patch}),false);
 const other=event(),data={friends:[{id:'friend'}],groups:[],events:[empty,{...other,id:'other'}]};const next=removeEmptyGroup(data,'group');
 assert.deepEqual(next.events,[data.events[1]]);assert.equal(next.friends,data.friends);assert.equal(data.events.length,2);assert.throws(()=>removeEmptyGroup(next,'group'));
});
test('삭제는 서버 성공 뒤에만 화면에 반영하고 실패하면 모임과 지출을 유지한다',async()=>{
 let data;let fail=true;const source=event();
 const store=createAccountStore({request:async body=>{if(!body)return {revision:1,data:{friends:[],groups:[],events:[source]}};if(fail)throw Error('offline');return {revision:2};},onData:value=>{data=value;},onError:()=>{},onSaving:()=>{}});
 await store.load();await assert.rejects(store.commit(current=>({...current,events:[removeExpense(current.events[0],'meal')]})),/offline/);assert.equal(data.events[0].expenses.length,1);
 fail=false;await store.commit(current=>({...current,events:[removeExpense(current.events[0],'meal')]}));assert.equal(data.events[0].expenses.length,0);
 fail=true;await assert.rejects(store.commit(current=>removeEmptyGroup(current,'group')),/offline/);assert.equal(data.events.length,1);
 fail=false;await store.commit(current=>removeEmptyGroup(current,'group'));assert.equal(data.events.length,0);store.dispose();
});
