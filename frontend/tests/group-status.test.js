const test=require('node:test');
const assert=require('node:assert/strict');
const {groupStatus}=require('../src/features/group/utils/group-status');
const {closeEvent}=require('../src/features/group/utils/event-draft');
const {recordTransfer,voidTransfer,finalizeSettlement}=require('../src/features/settlement/utils/payment-records');
const {settle}=require('../src/features/settlement/utils/settlement');

test('종료 후 입금이 모두 확인되어도 총무가 확정하기 전까지 정산 진행 중에 남는다',()=>{
  const active={id:'dinner',people:[{id:'a'},{id:'b'}],expenses:[{id:'meal',payer:'a',amount:10000,items:[{mode:'equal',amount:10000,people:['a','b']}]}],payments:[],closed:false};
  assert.equal(groupStatus(active),'active');
  const closed=closeEvent(active,'revision','2026-12-04T00:00:00Z');
  assert.equal(groupStatus(closed),'settling');
  assert.throws(()=>finalizeSettlement(closed),/남은 입금/);
  const paid=recordTransfer(closed,settle(closed.people,closed.expenses,closed.payments).transfers[0],'payment','2026-12-04T01:00:00Z');
  assert.equal(settle(paid.people,paid.expenses,paid.payments).transfers.length,0);
  assert.equal(groupStatus(paid),'settling');
  assert.equal(groupStatus(voidTransfer(paid,'payment','2026-12-04T02:00:00Z')),'settling');
  const final=finalizeSettlement(paid);
  assert.equal(groupStatus(final),'completed');
  assert.equal(groupStatus({...final,id:'shared:dinner',readOnly:true}),'completed');
});

test('지출이나 남은 송금이 없는 모임도 종료와 정산 완료를 별도로 처리한다',()=>{
  const empty={people:[{id:'a'},{id:'b'}],expenses:[],payments:[],closed:false};
  assert.equal(groupStatus(empty),'active');
  const closed=closeEvent(empty,'revision','2026-12-04T00:00:00Z');
  assert.equal(groupStatus(closed),'settling');
  assert.equal(groupStatus(finalizeSettlement(closed)),'completed');
});
