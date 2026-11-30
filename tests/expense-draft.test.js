const test = require('node:test');
const assert = require('node:assert/strict');
const { directItemTotal, normalizeExpense } = require('../expense-draft');
const { allocations } = require('../settlement');

test('직접 입력한 부담액 합계가 항목 금액으로 저장되고 결제 총액 검증에 쓰인다', () => {
  const item = { mode: 'direct', amount: '18000', shares: { a: '6000', b: '4000', c: '' } };
  const draft = { name: '저녁', payer: 'a', amount: '18000', items: [
    item,
    { mode: 'equal', amount: '8000', people: ['a', 'c'] },
  ] };

  assert.equal(directItemTotal(item), 10000);
  const expense = normalizeExpense(draft);
  assert.equal(expense.items[0].amount, 10000);
  assert.deepEqual(allocations(expense, ['a', 'b', 'c']), { a: 10000, b: 4000, c: 4000 });
  assert.throws(() => allocations(normalizeExpense({ ...draft, amount: '20000' }), ['a', 'b', 'c']), /합계/);
});
