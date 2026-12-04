const { test } = require('node:test');
const assert = require('node:assert/strict');
const { split, allocations, settle, transferAmounts } = require('../src/features/settlement/utils/settlement');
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
 assert.deepEqual(result.transfers,[
  {from:'b',to:'a',amount:18000}, {from:'b',to:'c',amount:3000},
  {from:'c',to:'a',amount:5000}, {from:'d',to:'a',amount:2000}, {from:'d',to:'c',amount:3000},
 ]);
 assert.deepEqual(transferAmounts(result.transfers,'c'),{receivable:6000,payable:5000});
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

test('중간정산을 마친 B는 새 결제자 C의 125000원 5인 N빵을 C에게 보낸다', () => {
 const members = ['a','b','c','d','e'].map(id => ({id}));
 const ids = members.map(person => person.id);
 const first = e('a',125000,[item(125000,ids)]);
 const payment = {id:'paid-b-a',from:'b',to:'a',amount:25000,kind:'interim'};
 const next = e('c',125000,[item(125000,ids)]);
 const result = settle(members,[first,next],[payment]);
 assert.deepEqual(result.transfers.filter(transfer=>transfer.from==='b'),[{from:'b',to:'c',amount:25000}]);
 assert.equal(result.totals.b.balance,-25000);
});

test('C에게 기존 A 채무가 남아 있어도 B의 새 부담금은 C에게 연결된다', () => {
 const members=['a','b','c','d','e'].map(id=>({id}));
 const ids=members.map(person=>person.id);
 const result=settle(members,[e('a',500000,[item(500000,ids)]),e('c',125000,[item(125000,ids)])],[{from:'b',to:'a',amount:100000}]);
 assert.deepEqual(result.transfers.filter(t=>t.from==='b'),[{from:'b',to:'c',amount:25000}]);
 assert.deepEqual(transferAmounts(result.transfers,'c'),{receivable:75000,payable:75000});
 assert.equal(result.totals.c.balance,0);
});

test('상호 채무와 순환 채무는 실제 송금 없이 상계한다', () => {
 const members=people.slice(0,3);
 const cycle=[e('a',10000,[item(10000,['b'])]),e('b',10000,[item(10000,['c'])]),e('c',10000,[item(10000,['a'])])];
 assert.deepEqual(settle(members,cycle).transfers,[]);
 const result=settle(members,[...cycle,e('c',6000,[item(6000,['b'])])]);
 assert.deepEqual(Object.fromEntries(Object.entries(result.totals).map(([id,total])=>[id,total.balance])),{a:0,b:-6000,c:6000});
 assert.deepEqual(settle(members,[...cycle,e('c',6000,[item(6000,['b'])])],result.transfers).transfers,[]);
 assert.deepEqual(settle(members,[e('a',10000,[item(10000,['b'])]),e('b',6000,[item(6000,['a'])])]).transfers,[{from:'b',to:'a',amount:4000}]);
});

test('이전 순잔액 방식으로 이미 전부 송금한 기록도 완료 상태를 유지한다', () => {
 const members=['a','b','c','d','e'].map(id=>({id}));
 const ids=members.map(person=>person.id);
 const expenses=[e('a',125000,[item(125000,ids)]),e('c',125000,[item(125000,ids)])];
 const payments=[{from:'b',to:'a',amount:25000},{from:'b',to:'a',amount:25000},{from:'d',to:'a',amount:25000},{from:'d',to:'c',amount:25000},{from:'e',to:'c',amount:50000}];
 assert.deepEqual(settle(members,expenses,payments).transfers,[]);
});

test('새 결제자의 송금 경로는 멤버 나열 및 지출 순서에 따라 다른 결제자로 바뀌지 않는다', () => {
 const ids=['a','b','c','d','e'];
 const expenses=[e('a',125000,[item(125000,ids)]),e('c',125000,[item(125000,ids)])];
 const payments=[{from:'b',to:'a',amount:25000}];
 for(let shift=0;shift<ids.length;shift++) {
  const members=[...ids.slice(shift),...ids.slice(0,shift)].map(id=>({id}));
  for(const ordered of [expenses,[...expenses].reverse()]) {
   assert.deepEqual(settle(members,ordered,payments).transfers.filter(t=>t.from==='b'),[{from:'b',to:'c',amount:25000}]);
  }
 }
});

test('여러 결제·중간정산 조합에서 안내된 송금을 실행하면 잔액과 남은 송금이 모두 0이 된다', () => {
 const members=['a','b','c','d','e'].map(id=>({id}));
 const ids=members.map(person=>person.id);
 let seed=913;
 const random=max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};
 for(let scenario=0;scenario<150;scenario++) {
  const expenses=Array.from({length:10},()=>{
   const payer=ids[random(ids.length)],amount=random(125000)+1;
   const participants=ids.filter(()=>random(3)!==0);
   return e(payer,amount,[item(amount,participants.length?participants:[payer])]);
  });
  const payments=Array.from({length:5},()=>{
   const from=random(ids.length),to=(from+1+random(ids.length-1))%ids.length;
   return {from:ids[from],to:ids[to],amount:random(10000)+1,voided:random(4)===0};
  });
  const snapshot=JSON.stringify({expenses,payments});
  const result=settle(members,expenses,payments);
  assert.equal(JSON.stringify({expenses,payments}),snapshot);
  for(const person of members) {
   const amounts=transferAmounts(result.transfers,person.id);
   assert.equal(amounts.receivable-amounts.payable,result.totals[person.id].balance);
  }
  assert.ok(result.transfers.every(t=>t.from!==t.to&&Number.isSafeInteger(t.amount)&&t.amount>0));
  const finished=settle(members,expenses,[...payments,...result.transfers]);
  assert.deepEqual(finished.transfers,[]);
  assert.ok(Object.values(finished.totals).every(value=>value.balance===0));
 }
});

test('다섯 명의 혼합 분배, 선결제, 중간송금 및 확인 취소를 독립적으로 계산한 잔액과 대조한다', () => {
 const ids = ['a', 'b', 'c', 'd', 'e'];
 const members = ids.map(id => ({ id }));
 const expenses = [
  e('a', 100001, [{ mode: 'ratio', amount: 100001, people: ['a', 'b', 'c'], ratios: { a: '50', b: '30', c: '20' } }]),
  e('b', 45002, [{ ...item(45002, ['b', 'c', 'd', 'e']), exempt: ['e'] }]),
  e('c', 73000, [{ mode: 'direct', amount: 45000, shares: { a: 17000, c: 5000, d: 23000 } }, item(28000, ['b', 'd', 'e'])]),
  { ...e('d', 12000, []), sponsored: true },
  e('e', 90005, [item(90005, ids)]),
  e('a', 12000, [{ mode: 'direct', amount: 12000, shares: { b: 3000, e: 9000 } }]),
 ];
 const payments = [
  { from: 'b', to: 'a', amount: 12000 },
  { from: 'd', to: 'b', amount: 15000 },
  { from: 'e', to: 'a', amount: 11000 },
  { from: 'c', to: 'a', amount: 25000 },
  { from: 'd', to: 'e', amount: 555, voided: true },
 ];
 const expected = {
  a: { paid: 112001, owed: 85002, balance: -21001 },
  b: { paid: 45002, owed: 75336, balance: -33334 },
  c: { paid: 73000, owed: 58002, balance: 39998 },
  d: { paid: 12000, owed: 77334, balance: -50334 },
  e: { paid: 90005, owed: 36334, balance: 64671 },
 };
 const result = settle(members, expenses, payments);
 assert.deepEqual(result.totals, expected);
 assert.deepEqual(settle(members, [...expenses].reverse(), [...payments].reverse()), result);

 const confirmed = [...payments];
 for (const transfer of [...result.transfers].reverse()) {
  assert.ok(settle(members, expenses, confirmed).transfers.some(next =>
   next.from === transfer.from && next.to === transfer.to && next.amount === transfer.amount));
  confirmed.push(transfer);
 }
 const finished = settle(members, expenses, confirmed);
 assert.deepEqual(finished.transfers, []);
 for (const id of ids) assert.deepEqual(finished.totals[id], { ...expected[id], balance: 0 });
});

test('원 단위 정수 범위 내의 최종 잔액은 중간 합이 커져도 정확하다', () => {
 const maximum = Number.MAX_SAFE_INTEGER;
 const members = people.slice(0, 2);
 const expenses = [e('a', maximum, [item(maximum, ['b'])])];
 const payments = [
  { from: 'a', to: 'b', amount: 1 },
  { from: 'b', to: 'a', amount: maximum },
 ];
 const transfer = { from: 'b', to: 'a', amount: 1 };
 const result = settle(members, expenses, payments);
 assert.deepEqual(result.totals, {
  a: { paid: maximum, owed: 0, balance: 1 },
  b: { paid: 0, owed: maximum, balance: -1 },
 });
 assert.deepEqual(result.transfers, [transfer]);
 assert.deepEqual(settle(members, expenses, [...payments].reverse()), result);
 assert.deepEqual(settle(members, expenses, [...payments, transfer]).transfers, []);
 assert.throws(() => settle(members, expenses, payments.slice(0, 1)), /금액이 너무 큽니다/);
});

test('A~E의 59,049가지 채무 방향 조합에서 순환만 제거하고 각자의 순잔액을 보존한다', () => {
 const ids = ['a', 'b', 'c', 'd', 'e'];
 const members = ids.map(id => ({ id }));
 const pairs = ids.flatMap((from, index) => ids.slice(index + 1).map(to => [from, to]));
 const edgeKey = (from, to) => from + to;
 const hasCycle = edges => {
  // Repeatedly remove members with no incoming edge (independent of the production cycle search).
  const remaining = new Set(ids);
  while (remaining.size) {
   const incoming = new Set(edges.filter(edge => remaining.has(edge.from)).map(edge => edge.to));
   const source = [...remaining].find(id => !incoming.has(id));
   if (!source) return true;
   remaining.delete(source);
  }
  return false;
 };

 for (let scenario = 0; scenario < 3 ** pairs.length; scenario++) {
  let bits = scenario;
  const debts = [], expectedBalances = new Map(ids.map(id => [id, 0]));
  for (const [index, [a, b]] of pairs.entries()) {
   const direction = bits % 3;
   bits = Math.floor(bits / 3);
   if (!direction) continue;
   const [from, to] = direction === 1 ? [a, b] : [b, a];
   const amount = index + 1;
   debts.push({ from, to, amount });
   expectedBalances.set(from, expectedBalances.get(from) - amount);
   expectedBalances.set(to, expectedBalances.get(to) + amount);
  }

  const expenses = debts.map(({ from, to, amount }) => e(to, amount, [item(amount, [from])]));
  const { totals, transfers } = settle(members, expenses);
  const originalAmounts = new Map(debts.map(({ from, to, amount }) => [edgeKey(from, to), amount]));
  for (const { from, to, amount } of transfers) {
   assert.ok(Number.isSafeInteger(amount) && amount > 0 && amount <= originalAmounts.get(edgeKey(from, to)), `조합 ${scenario}`);
   expectedBalances.set(from, expectedBalances.get(from) + amount);
   expectedBalances.set(to, expectedBalances.get(to) - amount);
  }
  assert.ok(ids.every(id => expectedBalances.get(id) === 0), `송금 후 잔액이 남는 조합 ${scenario}`);
  assert.equal(hasCycle(transfers), false, `순환 송금이 남는 조합 ${scenario}`);
  assert.equal(transfers.length < debts.length, hasCycle(debts), `송금 건수 조합 ${scenario}`);
  const finished = settle(members, expenses, transfers);
  assert.equal(finished.transfers.length, 0, `중복 송금 조합 ${scenario}`);
  for (const id of ids) assert.deepEqual(finished.totals[id], { ...totals[id], balance: 0 });
 }
});
