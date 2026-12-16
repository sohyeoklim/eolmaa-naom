const test=require('node:test'),assert=require('node:assert/strict');
const {settlementMemberCards}=require('../src/features/settlement/utils/settlement-member-cards');
const {settleEvent}=require('../src/features/settlement/utils/settlement');
const {recordTransfer,voidTransfer}=require('../src/features/settlement/utils/payment-records');

test('my incoming and outgoing transfers appear in my card once, while unrelated transfers stay with their sender',()=>{
 const event={people:[{id:'a',name:'같은 이름'},{id:'b',name:'같은 이름'},{id:'c',name:'다른 멤버'}],payments:[]};
 const result={transfers:[{from:'a',to:'b',amount:100},{from:'b',to:'c',amount:200},{from:'c',to:'a',amount:300}]};
 const before=JSON.stringify(event),cards=settlementMemberCards(event,result,'b');
 assert.deepEqual(cards.map(card=>card.id),['b','a','c']);
 assert.deepEqual(cards[0].transfers,result.transfers.slice(0,2));
 assert.equal(cards[0].receivable,100);assert.equal(cards[0].payable,200);
 assert.deepEqual(cards[2].transfers,[result.transfers[2]]);
 assert.equal(cards.flatMap(card=>card.transfers).length,result.transfers.length);
 assert.equal(JSON.stringify(event),before);
 for(const missing of [null,'unknown']){
  const unlinked=settlementMemberCards(event,result,missing);
  assert.deepEqual(unlinked.map(card=>card.id),['a','b','c']);
  assert.ok(unlinked.every(card=>card.transfers.every(transfer=>transfer.from===card.id)));
  assert.equal(unlinked.flatMap(card=>card.transfers).length,3);
 }
});

test('confirmed, cancelled and reconfirmed transfers remain in the same card without duplicating payment history',()=>{
 const event={closed:true,settlementMethod:'net',people:[{id:'a',name:'가람'},{id:'b',name:'나래'}],payments:[],
  expenses:[{payer:'a',amount:20000,items:[{amount:20000,people:['a','b']}]}]};
 const transfer=settleEvent(event).transfers[0];
 const paid=recordTransfer(event,transfer,'first','2026-12-01T00:00:00Z');
 const cancelled=voidTransfer(paid,'first','2026-12-01T01:00:00Z');
 const repaid=recordTransfer(cancelled,transfer,'second','2026-12-01T02:00:00Z');
 for(const model of [paid,cancelled,repaid]){
  const cards=settlementMemberCards(model,settleEvent(model),'a');
  assert.equal(cards.flatMap(card=>card.payments).length,model.payments.length);
  assert.equal(cards[0].payments.length,model.payments.length);
  assert.equal(cards[0].transfers.length,model===cancelled?1:0);
 }
 const history=settlementMemberCards(repaid,settleEvent(repaid),'a')[0].payments;
 assert.deepEqual(history.map(payment=>payment.id),['second','first']);
 assert.equal(history[1].voided,true);
});
