const test = require('node:test');
const assert = require('node:assert/strict');
const { recordTransfer, voidTransfer, finalizeSettlement } = require('../src/features/settlement/utils/payment-records');
const { settle } = require('../src/features/settlement/utils/settlement');
const { settlementSummary } = require('../src/features/settlement/utils/settlement-summary');
const expense = (id, payer, amount) => ({ id, name: id, payer, amount, items: [{ mode: 'equal', amount, people: ['a', 'b'] }] });
const event = () => ({ people: [{ id: 'a' }, { id: 'b' }], expenses: [expense('dinner', 'a', 20000)], payments: [], closed: false, revisions: [] });
const transfer = { from: 'b', to: 'a', amount: 10000 };

test('중간정산은 모임을 종료하지 않고 이력을 남기며 중복·변경된 송금을 거부한다', () => {
  const before = event();
  const recorded = recordTransfer(before, transfer, 'p1', '2026-12-01T00:00:00Z');
  assert.equal(recorded.closed, false);
  assert.equal(recorded.payments[0].kind, 'interim');
  assert.equal(recorded.payments[0].at, '2026-12-01T00:00:00Z');
  assert.deepEqual(settle(recorded.people, recorded.expenses, recorded.payments).transfers, []);
  assert.deepEqual(before.payments, []);
  assert.equal(recordTransfer(recorded, transfer, 'p2', 'later'), null);
  assert.equal(recordTransfer(before, { ...transfer, amount: 9999 }, 'p3', 'later'), null);
  assert.equal(recordTransfer(before, { ...transfer, to: 'outsider' }, 'p4', 'later'), null);
  const summary = settlementSummary({ ...recorded, name: '모임' }, []);
  assert.match(summary, /\[모임 중간정산\]/);
  assert.match(summary, /중간정산 내역/);
  assert.match(summary, /10,000원 · 확인됨/);
});

test('중간정산 후 새 지출은 이미 송금한 금액을 보존한 채 잔액에 반영한다', () => {
  const recorded = recordTransfer(event(), transfer, 'p1', 'now');
  const next = { ...recorded, expenses: [...recorded.expenses, expense('coffee', 'b', 6000)] };
  assert.deepEqual(settle(next.people, next.expenses, next.payments).transfers, [{ from: 'a', to: 'b', amount: 3000 }]);
  assert.equal(next.payments[0].amount, 10000);
  assert.equal(next.closed, false);
});

test('중간정산 확인 취소는 원본을 지우지 않고 잔액을 되돌린다', () => {
  const recorded = recordTransfer(event(), transfer, 'p1', 'now');
  const voided = voidTransfer(recorded, 'p1', 'later');
  assert.equal(voided.payments[0].voided, true);
  assert.equal(voided.payments[0].voidedAt, 'later');
  assert.equal(voided.payments[0].kind, 'interim');
  assert.equal(recorded.payments[0].voided, false);
  assert.deepEqual(settle(voided.people, voided.expenses, voided.payments).transfers, [transfer]);
  assert.equal(voidTransfer(voided, 'p1', 'again'), null);
});

test('종료된 모임의 송금은 최종 정산으로 구분한다', () => {
  const recorded = recordTransfer({ ...event(), closed: true }, transfer, 'p1', 'now');
  assert.equal(recorded.closed, true);
  assert.equal(recorded.payments[0].kind, 'final');
});

test('종료 후 남은 입금이 없을 때만 정산을 확정하고 이후 입금 기록을 잠근다', () => {
  assert.throws(() => finalizeSettlement(event()), /종료한 모임/);
  const closed = { ...event(), closed: true };
  assert.throws(() => finalizeSettlement(closed), /남은 입금/);
  const paid = recordTransfer(closed, transfer, 'p1', 'now');
  const locked = finalizeSettlement(paid);
  assert.equal(locked.settlementFinalized, true);
  assert.deepEqual(locked.payments, paid.payments);
  assert.equal(voidTransfer(locked, 'p1', 'later'), null);
  assert.equal(recordTransfer(locked, transfer, 'p2', 'later'), null);
  assert.throws(() => finalizeSettlement(locked), /정산 상태/);
});

test('B가 A에게 중간정산한 뒤 C가 결제하면 B의 송금 확인 대상도 C가 된다', () => {
  const ids=['a','b','c','d','e'];
  const makeExpense=payer=>({payer,amount:125000,items:[{mode:'equal',amount:125000,people:ids}]});
  const next={people:ids.map(id=>({id})),expenses:[makeExpense('a'),makeExpense('c')],payments:[{id:'old',from:'b',to:'a',amount:25000,kind:'interim'}],closed:false};
  assert.equal(recordTransfer(next,{from:'b',to:'a',amount:25000},'wrong','now'),null);
  const recorded=recordTransfer(next,{from:'b',to:'c',amount:25000},'new','now');
  assert.equal(recorded.payments.at(-1).to,'c');
  assert.equal(recorded.payments.at(-1).kind,'interim');
  assert.equal(settle(recorded.people,recorded.expenses,recorded.payments).totals.b.balance,0);
  assert.equal(next.payments.length,1);
});
