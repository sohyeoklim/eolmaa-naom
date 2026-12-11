const test = require('node:test');
const assert = require('node:assert/strict');
const { ratioUnits, equalRatios, validateRatios, ratioAllocations, ratioPreview } = require('../src/features/expense/utils/ratio-split');
const { normalizeExpense, validateExpenseDraft, directItems, syncSplitTotal } = require('../src/features/expense/utils/expense-draft');
const { allocations, settle } = require('../src/features/settlement/utils/settlement');
const { describeExpense, settlementSummary } = require('../src/features/settlement/utils/settlement-summary');
const ids = ['a', 'b', 'c'];
const people = ids.map(id => ({ id, name: id.toUpperCase() }));
const draft = (amount = '100001') => ({ id: 'expense', name: '식사', category: 'meal', date: '2026-12-02', payer: 'a', amount,
  items: [{ id: 'ratio-item', name: '', mode: 'ratio', amount, people: ids, ratios: { a: '50', b: '30', c: '20' }, shares: {} }] });

test('60:40과 50:30:20은 멤버별 금액을 계산하고 미참여자는 부담하지 않는다', () => {
  assert.deepEqual(ratioAllocations(100000, { a: '60', b: '40' }, ['b', 'a'], ids), { a: 60000, b: 40000 });
  assert.deepEqual(allocations(normalizeExpense(draft('100000')), [...ids, 'd']), { a: 50000, b: 30000, c: 20000, d: 0 });
});

test('남은 비율은 입력한 값을 유지하고 빈 칸에만 0.01% 단위로 채운다',()=>{
 const {fillRemainingRatios}=require('../src/features/expense/utils/ratio-split');
 const original={a:'33.33',b:'',c:''},next=fillRemainingRatios(original,['a','b','c']);
 assert.deepEqual(next,{a:'33.33',b:'33.34',c:'33.33'});assert.equal(original.b,'');validateRatios(next,['a','b','c']);
 assert.equal(fillRemainingRatios({a:'101',b:''},['a','b']),null);
 assert.equal(fillRemainingRatios({a:'50',b:'50'},['a','b']),null);
 assert.deepEqual(fillRemainingRatios({a:'100',b:''},['a','b']),{a:'100',b:'0'});
});

test('원 미만 잔여가 큰 순서로 배분하고 동률은 모임 멤버 순서를 따른다', () => {
  assert.deepEqual(ratioAllocations(100001, { a: '50', b: '30', c: '20' }, ids), { a: 50001, b: 30000, c: 20000 });
  assert.deepEqual(ratioAllocations(1, { a: '20', b: '80' }, ['a', 'b']), { a: 0, b: 1 });
  assert.deepEqual(ratioAllocations(1, { a: '50', b: '50' }, ['b', 'a'], ids), { a: 1, b: 0 });
});

test('소수 비율을 정수 단위로 검증하고 반올림으로 잘못된 합계를 통과시키지 않는다', () => {
  assert.equal(ratioUnits('33.33'), 3333);
  assert.deepEqual(ratioAllocations(100, { a: '33.34', b: '33.33', c: '33.33' }, ids), { a: 34, b: 33, c: 33 });
  for (const value of ['', '-1', '100.01', '33.333', '1e2', 'NaN', 'Infinity']) assert.equal(ratioUnits(value), null);
  assert.throws(() => validateRatios({ a: '50', b: '49.99' }, ['a', 'b']), /100%/);
  assert.throws(() => validateRatios({ a: '50', b: '50.01' }, ['a', 'b']), /100%/);
});

test('미입력·범위 초과·잘못된 멤버·합계 오류는 저장과 계산 모두 거부한다', () => {
  const invalid = [
    { people: [], ratios: {} },
    { people: ['a', 'a'], ratios: { a: '100' } },
    { people: ['a', 'unknown'], ratios: { a: '50', unknown: '50' } },
    { people: ['a', 'b'], ratios: { a: '100' } },
    { people: ['a', 'b'], ratios: { a: '60', b: '60' } },
    { people: ['a', 'b'], ratios: { a: '50', b: '-50' } },
    { people: ['a', 'b'], ratios: { a: '50', b: '50', c: '0' } },
  ];
  for (const patch of invalid) {
    const candidate = draft(); candidate.items[0] = { ...candidate.items[0], ...patch };
    assert.throws(() => validateExpenseDraft(candidate, ids));
    assert.throws(() => allocations(normalizeExpense(candidate), ids));
  }
});

test('총액을 수정하면 비율을 유지한 채 금액을 다시 계산하고 0%도 지원한다', () => {
  const candidate = draft('200000');
  candidate.items[0].ratios = { a: '0', b: '60', c: '40' };
  validateExpenseDraft(candidate, ids);
  assert.equal(syncSplitTotal(candidate).amount, '200000');
  assert.deepEqual(allocations(normalizeExpense(candidate), ids), { a: 0, b: 120000, c: 80000 });
});

test('입력 중 예상액은 입력한 퍼센트로 계산하고 부족한 합계를 자동 보정하지 않는다', () => {
  assert.deepEqual(ratioPreview(100000, { a: '50', b: '20', c: '' }, ids), { a: 50000, b: 20000, c: null });
  assert.deepEqual(ratioPreview(NaN, { a: '50', b: '30', c: '20' }, ids), {});
  assert.deepEqual(ratioPreview(100001, { a: '50', b: '30', c: '20' }, ids), ratioAllocations(100001, { a: '50', b: '30', c: '20' }, ids));
});

test('큰 금액도 정밀도를 잃지 않고 총액과 정확히 일치한다', () => {
  const amount = Number.MAX_SAFE_INTEGER;
  const shares = ratioAllocations(amount, { a: '50', b: '30', c: '20' }, ids);
  assert.equal(Object.values(shares).reduce((sum, value) => sum + value, 0), amount);
  assert.deepEqual(shares, { a: 4503599627370496, b: 2702159776422297, c: 1801439850948198 });
  for (const invalid of [-1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => ratioAllocations(invalid, { a: '100' }, ['a']));
});

test('여러 인원의 균등 비율과 원 단위 분배는 항상 합계가 맞는다', () => {
  for (let count = 1; count <= 50; count++) {
    const members = Array.from({ length: count }, (_, index) => `m${index}`);
    const ratios = equalRatios(members);
    validateRatios(ratios, members);
    for (const amount of [0, 1, 101, 100001, Number.MAX_SAFE_INTEGER]) {
      const shares = ratioAllocations(amount, ratios, members);
      assert.equal(Object.values(shares).reduce((sum, value) => sum + value, 0), amount);
      assert.ok(Object.values(shares).every(value => Number.isSafeInteger(value) && value >= 0));
    }
  }
});

test('저장·재조회·금액별 전환·정산·공유에서도 같은 부담액과 비율을 유지한다', () => {
  const candidate = draft();
  validateExpenseDraft(candidate, ids);
  const saved = JSON.parse(JSON.stringify(normalizeExpense(candidate)));
  assert.equal(saved.items[0].mode, 'ratio');
  assert.deepEqual(saved.items[0].ratios, candidate.items[0].ratios);
  const before = allocations(saved, ids);
  const direct = { ...candidate, items: directItems(candidate.items, ids) };
  assert.deepEqual(allocations(normalizeExpense(direct), ids), before);
  const result = settle(people, [saved]);
  assert.deepEqual(result.transfers, [{ from: 'b', to: 'a', amount: 30000 }, { from: 'c', to: 'a', amount: 20000 }]);
  assert.match(describeExpense(saved, people).items[0], /비율 A 50%, B 30%, C 20%/);
  assert.match(settlementSummary({ name: '모임', people, expenses: [saved], payments: [] }, result.transfers), /비율 A 50%, B 30%, C 20%/);
  assert.deepEqual(settle(people, [saved], result.transfers).transfers, []);
});
