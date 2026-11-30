const { test } = require('node:test');
const assert = require('node:assert/strict');
const { split, allocations, settle } = require('../settlement');
const people = ['a','b','c','d'].map(id => ({ id }));
const e = (payer, amount, items) => ({ payer, amount, items });
const item = (amount, people) => ({ amount, people });
test('비용 빼주기: 빠진 사람은 0원, 나머지가 정확하게 부담', () => {
 const expense=e('a',10001,[{...item(10001,['a','b','c']),exempt:['a']}]);
 assert.deepEqual(allocations(expense,['a','b','c']),{a:0,b:5001,c:5000});
 assert.throws(()=>allocations(e('a',100,[{...item(100,['a']),exempt:['a']}]),['a','b']));
});
test('내가 살게: 실제 결제와 본인 부담이 같아 다른 사람에게 청구 없음', () => {
 const gift={...e('a',30000,[]),sponsored:true};
 const result=settle(people,[gift]);
 assert.deepEqual(result.transfers,[]);
 assert.equal(result.totals.a.paid,30000); assert.equal(result.totals.a.owed,30000);
 assert.throws(()=>allocations({...gift,amount:-1},['a','b']));
});
test('합류한 사람은 기존 지출을 부담하지 않고, 본인 부담 기록 수정도 확인된 송금 보존', () => {
 const prior=e('a',10000,[item(10000,['a','b'])]);
 assert.equal(settle(people,[prior]).totals.c.owed,0);
 const result=settle(people,[{...prior,sponsored:true}],[{from:'b',to:'a',amount:5000}]);
 assert.deepEqual(result.transfers,[{from:'a',to:'b',amount:5000}]);
});
test('한 사람이 결제하고 균등 분할', () => {
 const result = settle(people.slice(0, 3), [e('a', 30000, [item(30000, ['a','b','c'])])]);
 assert.deepEqual(result.transfers, [{from:'b',to:'a',amount:10000},{from:'c',to:'a',amount:10000}]);
});
test('개인 메뉴와 공동 메뉴, 다른 활동 참여자 및 여러 결제자', () => {
 const food = e('a', 37000, [item(10000,['a']),item(13000,['b']),item(8000,['a','b','c','d']),item(6000,['b','c'])]);
 assert.deepEqual(allocations(food, ['a','b','c','d']), {a:12000,b:18000,c:5000,d:2000});
 const result = settle(people, [food, e('c', 9000, [item(9000,['b','c','d'])])]);
 assert.deepEqual(Object.fromEntries(Object.entries(result.totals).map(([id,t]) => [id,t.balance])), {a:25000,b:-21000,c:1000,d:-5000});
 assert.equal(result.transfers.reduce((s,t)=>s+t.amount,0), 26000);
});
test('나머지는 참여자 순서대로 배분', () => assert.deepEqual(split(10,['c','a','b'],['a','b','c']), {a:4,b:3,c:3}));
test('직접 입력 검증과 금액 불일치 거부', () => {
 assert.deepEqual(allocations(e('a', 8, [{mode:'direct',amount:8,shares:{a:3,b:5}}]), ['a','b']), {a:3,b:5});
 assert.throws(() => allocations(e('a', 9, [item(8,['a'])]), ['a','b']));
 assert.throws(() => allocations(e('a', 8, [{mode:'direct',amount:8,shares:{a:3,b:4}}]), ['a','b']));
});
test('확인된 송금은 수정 후에도 반영되어 과납 시 반환을 제안', () => {
 const payment = {from:'b',to:'a',amount:10000};
 let result = settle(people.slice(0,2), [e('a',20000,[item(20000,['a','b'])])], [payment]);
 assert.deepEqual(result.transfers, []);
 result = settle(people.slice(0,2), [e('a',12000,[item(12000,['a','b'])])], [payment]);
 assert.deepEqual(result.transfers, [{from:'a',to:'b',amount:4000}]);
 assert.deepEqual(settle(people.slice(0,2), [], [payment]).transfers, [{from:'a',to:'b',amount:10000}]);
 assert.deepEqual(settle(people.slice(0,2), [e('a',12000,[item(12000,['a','b'])])], [{...payment,voided:true}]).transfers, [{from:'b',to:'a',amount:6000}]);
});
