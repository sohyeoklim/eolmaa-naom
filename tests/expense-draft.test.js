const test = require('node:test');
const assert = require('node:assert/strict');
const { directItemTotal, directExpenseTotal, syncDirectTotal, normalizeExpense, directItems, validateExpenseDraft } = require('../src/features/expense/utils/expense-draft');
const { allocations, settle } = require('../src/features/settlement/utils/settlement');
const { describeExpense } = require('../src/features/settlement/utils/settlement-summary');
const { applyTravelTotal, convertToWon, parseForeignAmount } = require('../src/features/expense/utils/travel-expenses');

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

test('N빵에서 직접 입력으로 바꿔도 나머지 1원과 면제된 사람의 부담은 유지된다', () => {
  const draft = { name: '식사', payer: 'a', amount: '10001', items: [
    { id: 'food', mode: 'equal', amount: '10001', people: ['a', 'b', 'c'], exempt: ['c'] },
  ] };
  const before = allocations(normalizeExpense(draft), ['a', 'b', 'c']);
  const changed = { ...draft, items: directItems(draft.items, ['a', 'b', 'c']) };
  assert.deepEqual(allocations(normalizeExpense(changed), ['a', 'b', 'c']), before);
  assert.deepEqual(changed.items[0].shares, { a: 5001, b: 5000 });
  assert.equal(draft.items[0].mode, 'equal');
});

test('저장 시 빠진 입력을 구체적으로 안내한다', () => {
  const draft = { name: '', payer: 'a', amount: '', items: [{ mode: 'equal', amount: '', people: [] }] };
  assert.throws(() => validateExpenseDraft(draft, ['a']), /지출 이름/);
  assert.throws(() => validateExpenseDraft({ ...draft, name: '식사' }, ['a']), /총 결제 금액/);
  assert.throws(() => validateExpenseDraft({ ...draft, name: '식사', category: 'meal', amount: '1000', items: [{ mode: 'direct', shares: {} }] }, ['a']), /멤버별 부담액/);
});

test('유효한 카테고리가 있어야 저장할 수 있고 기존 미분류 지출은 계속 정산된다', () => {
  const draft = { name: '식사', payer: 'a', amount: '1000', items: [{ mode: 'equal', amount: '1000', people: ['a', 'b'] }] };
  for (const category of [undefined, '', 'unknown']) {
    for (const sponsored of [false, true]) {
      assert.throws(() => validateExpenseDraft({ ...draft, category, sponsored }, ['a', 'b']), /카테고리/);
    }
  }
  validateExpenseDraft({ ...draft, category: 'other' }, ['a', 'b']);
  assert.deepEqual(allocations(normalizeExpense(draft), ['a', 'b']), { a: 500, b: 500 });
});

function alcoholDraft({ total = '100003', alcohol = '30001', members = ['a', 'b', 'c', 'd'], exempt = ['a', 'c'] } = {}) {
  return { name: '회식', payer: 'a', amount: total, category: 'drinks', splitMode: 'alcohol', items: [
    { id: 'shared', mode: 'equal', people: members },
    { id: 'alcohol', mode: 'equal', amount: alcohol, exempt },
  ] };
}

test('술값을 제외한 공동 비용과 술값의 나머지 원 단위를 따로 나눠 정산에 반영한다', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const people = ids.map(id => ({ id, name: id.toUpperCase() }));
  const draft = alcoholDraft();
  validateExpenseDraft(draft, ids);
  const saved = JSON.parse(JSON.stringify(normalizeExpense(draft)));
  assert.equal(saved.items[0].amount, 70002);
  assert.equal(saved.items[1].amount, 30001);
  assert.deepEqual(allocations(saved, ids), { a: 17501, b: 32502, c: 17500, d: 32500, e: 0 });
  assert.deepEqual(settle(people, [saved]).transfers, [
    { from: 'b', to: 'a', amount: 32502 },
    { from: 'c', to: 'a', amount: 17500 },
    { from: 'd', to: 'a', amount: 32500 },
  ]);
  assert.match(describeExpense(saved, people).items[1], /술값 30,001원.*A 술값 제외.*C 술값 제외/);
  const edited = normalizeExpense({ ...saved, amount: '30001' });
  assert.deepEqual(allocations(edited, ids), { a: 0, b: 15001, c: 0, d: 15000, e: 0 });
  const direct = { ...saved, splitMode: undefined, items: directItems(saved.items, ids) };
  assert.deepEqual(allocations(normalizeExpense(direct), ids), allocations(saved, ids));
});

test('술값 제외는 결제 금액·카테고리·참여자 범위를 검증한다', () => {
  const ids = ['a', 'b', 'c', 'd'];
  for (const alcohol of ['', '0', '-1', '1.5', '1e3', '9007199254740992']) {
    assert.throws(() => validateExpenseDraft(alcoholDraft({ alcohol }), ids), /술값을 0원보다 큰 정수로/);
  }
  assert.throws(() => validateExpenseDraft(alcoholDraft({ total: '30000' }), ids), /총 결제 금액 이하/);
  assert.throws(() => validateExpenseDraft({ ...alcoholDraft(), category: 'meal' }, ids), /술자리 카테고리/);
  assert.throws(() => validateExpenseDraft(alcoholDraft({ exempt: [] }), ids), /술을 마시지 않은 멤버를 선택/);
  assert.throws(() => validateExpenseDraft(alcoholDraft({ exempt: ['b', 'b'] }), ids), /함께 나눌 멤버 중/);
  assert.throws(() => validateExpenseDraft(alcoholDraft({ exempt: ['e'] }), ids), /함께 나눌 멤버 중/);
  assert.throws(() => validateExpenseDraft(alcoholDraft({ exempt: ids }), ids), /술값을 나눌 멤버가/);
  assert.throws(() => validateExpenseDraft(alcoholDraft({ members: ['a', 'c', 'e'] }), ids), /부담자/);
  assert.equal(allocations(normalizeExpense(alcoholDraft({ total: String(Number.MAX_SAFE_INTEGER), alcohol: String(Number.MAX_SAFE_INTEGER), exempt: ['a', 'b', 'c'] })), ids).d, Number.MAX_SAFE_INTEGER);
});

test('지출 오류에 입력 위치를 전달해 술값과 제외 멤버를 각각 안내한다', () => {
  const ids = ['a', 'b', 'c', 'd'];
  assert.throws(() => validateExpenseDraft(alcoholDraft({ alcohol: '100004' }), ids), { field: 'alcoholAmount' });
  assert.throws(() => validateExpenseDraft(alcoholDraft({ exempt: [] }), ids), { field: 'alcoholMembers' });
  assert.throws(() => validateExpenseDraft(alcoholDraft({ members: [] }), ids), { field: 'alcoholPeople' });
  assert.throws(() => validateExpenseDraft({ ...alcoholDraft(), category: undefined }, ids), { field: 'category' });
  assert.throws(() => normalizeExpense(alcoholDraft({ alcohol: '100004' })), { field: 'alcoholAmount' });
});

test('외화 지출은 한 번 환산한 원화 총액으로 분배하며 외화 원본을 함께 보관한다', () => {
  const order = ['a', 'b', 'c'];
  const foreignPayment = { currency: 'JPY', minorAmount: parseForeignAmount('6,000', 'JPY'), rate: '9.05', rateDate: '2026-11-28' };
  const amount = String(convertToWon(foreignPayment.currency, foreignPayment.minorAmount, foreignPayment.rate));
  const draft = applyTravelTotal({ name: '일본 식사', payer: 'a', category: 'meal', foreignPayment,
    items: [{ mode: 'ratio', people: order, ratios: { a: '50', b: '30', c: '20' } }],
  }, amount);
  validateExpenseDraft(draft, order);
  const expense = JSON.parse(JSON.stringify(normalizeExpense(draft)));
  assert.equal(expense.amount, 54300);
  assert.deepEqual(expense.foreignPayment, foreignPayment);
  assert.deepEqual(allocations(expense, order), { a: 27150, b: 16290, c: 10860 });
  assert.match(describeExpense(expense, order.map(id=>({id,name:id}))).payment, /¥6,000 → 54,300원/);
});

test('금액별 입력은 메뉴 여러 개의 멤버별 합계를 총 결제금액에 자동 반영한다', () => {
  const draft = { name: '식사', payer: 'a', amount: '', category: 'meal', items: [
    { id: 'one', mode: 'direct', shares: { a: '5000', b: '7000', c: '' } },
    { id: 'two', mode: 'direct', shares: { a: '3000', b: '0' } },
  ] };
  const synced = syncDirectTotal(draft);
  assert.equal(synced.amount, '15000');
  assert.equal(synced.category, 'meal');
  assert.equal(draft.amount, '');
  assert.deepEqual(allocations(normalizeExpense(synced), ['a', 'b', 'c']), { a: 8000, b: 7000, c: 0 });
  assert.equal(syncDirectTotal({ ...synced, items: synced.items.slice(0, 1) }).amount, '12000');
});

test('먼저 입력한 총액은 확인 전 유지하고 명시적으로 조정하면 합계와 일치한다', () => {
  const draft = { name: '식사', payer: 'a', amount: '20000', items: [{ mode: 'direct', shares: { a: '7000', b: '5000' } }] };
  assert.equal(directExpenseTotal(draft), 12000);
  assert.equal(syncDirectTotal(draft, true).amount, '20000');
  const adjusted = syncDirectTotal(draft);
  assert.equal(adjusted.amount, '12000');
  assert.deepEqual(allocations(normalizeExpense(adjusted), ['a', 'b']), { a: 7000, b: 5000 });
  assert.equal(syncDirectTotal({ ...adjusted, items: [{ mode: 'direct', shares: { a: '8000', b: '5000' } }] }).amount, '13000');
});

test('균등·혼합·내가 살게 및 잘못된 숫자는 자동 합산으로 덮어쓰지 않는다', () => {
  const equal = { amount: '10000', items: [{ mode: 'equal', amount: '10000', people: ['a'] }] };
  assert.equal(directExpenseTotal(equal), null);
  assert.equal(syncDirectTotal(equal), equal);
  const mixed = { ...equal, items: [...equal.items, { mode: 'direct', shares: { a: '1000' } }] };
  assert.equal(syncDirectTotal(mixed), mixed);
  const sponsored = { ...equal, sponsored: true, items: [{ mode: 'direct', shares: { a: '5000' } }] };
  assert.equal(syncDirectTotal(sponsored), sponsored);
  for (const shares of [{ a: 'not-money' }, { a: String(Number.MAX_SAFE_INTEGER), b: '1' }]) {
    const draft = { amount: '10000', items: [{ mode: 'direct', shares }] };
    assert.ok(Number.isNaN(directExpenseTotal(draft)));
    assert.equal(syncDirectTotal(draft), draft);
  }
});
