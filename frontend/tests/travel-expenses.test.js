const test = require('node:test');
const assert = require('node:assert/strict');
const { travelCurrencyOf, parseForeignAmount, formatForeignAmount, foreignMoney, convertToWon, savedTravelRate,
  travelExpenseSections, foreignDirectTotal, foreignDirectItems, seedForeignShares,
  travelDisplayCurrencies, travelDisplayRate, travelAmountDisplay, previousRateDate } = require('../src/features/expense/utils/travel-expenses');
const { normalizeExpense, validateExpenseDraft } = require('../src/features/expense/utils/expense-draft');
const { allocations } = require('../src/features/settlement/utils/settlement');
const { describeExpense } = require('../src/features/settlement/utils/settlement-summary');
const { loadTravelRate } = require('../src/features/expense/api/travel-rates');

test('전날 환율 조회일은 연도·월 경계와 윤년을 UTC 날짜로 계산한다', () => {
  assert.equal(previousRateDate('2026-01-01'), '2025-12-31');
  assert.equal(previousRateDate('2024-03-01'), '2024-02-29');
  assert.equal(previousRateDate('2025-03-01'), '2025-02-28');
  assert.equal(previousRateDate('2026-12-04'), '2026-12-03');
  assert.equal(previousRateDate('2025-02-29'), '');
  assert.equal(previousRateDate(''), '');
});

test('전날이 휴일이면 그 이전 고시일 환율을 사용하고 이후 고시일은 거절한다', async () => {
  const date=previousRateDate('2025-08-18');
  const fetchRate=async url=>{
    assert.equal(new URL(url).searchParams.get('date'),'2025-08-17');
    return {ok:true,json:async()=>({base:'JPY',quote:'KRW',date:'2025-08-15',rate:9.45})};
  };
  assert.equal((await loadTravelRate('JPY',date,{fetchRate})).rateDate,'2025-08-15');
  await assert.rejects(loadTravelRate('JPY',date,{fetchRate:async()=>({ok:true,json:async()=>({base:'JPY',quote:'KRW',date:'2025-08-18',rate:9.45})})}),/기준 환율/);
});

test('엔화 정수와 달러 센트를 정밀하게 환산해 원 단위로 반올림한다', () => {
  assert.equal(parseForeignAmount('6,000', 'JPY'), 6000);
  assert.equal(parseForeignAmount('13.37', 'USD'), 1337);
  assert.equal(convertToWon('USD', 1337, '1300.1234'), 17383);
  assert.equal(convertToWon('JPY', 1, '9.5'), 10);
  assert.equal(convertToWon('JPY', 1, '9.499999999999'), 9);
  assert.equal(convertToWon('JPY', Number.MAX_SAFE_INTEGER, '1'), Number.MAX_SAFE_INTEGER);
  assert.equal(convertToWon('JPY', Number.MAX_SAFE_INTEGER, '1.01'), null);
  assert.equal(formatForeignAmount('USD', 100050), '1,000.50');
  assert.equal(foreignMoney({ currency: 'JPY', minorAmount: 6000n }), '¥6,000');
  assert.equal(parseForeignAmount('6.5', 'JPY'), null);
  assert.equal(parseForeignAmount('6.005', 'USD'), null);
});

test('새 지출은 여행 통화를 쓰고 기존 지출은 저장 당시 통화를 유지한다', () => {
  const trip = { type: '여행', travelCurrency: 'JPY' };
  assert.equal(travelCurrencyOf(trip), 'JPY');
  assert.equal(travelCurrencyOf(trip, { foreignPayment: { currency: 'USD' } }), 'USD');
  assert.equal(travelCurrencyOf(trip, { amount: 10000 }), 'KRW');
  assert.equal(travelCurrencyOf({ type: '여행' }), 'KRW');
  assert.equal(travelCurrencyOf({ type: '모임', travelCurrency: 'JPY' }), 'KRW');
});

test('엔화 금액별 분할은 멤버 순서로 나머지를 배분해 원화 합계를 맞춘다', () => {
  const payment = { currency: 'JPY', minorAmount: 2, rate: '10.499' };
  const items = [{ id: 'meal', mode: 'direct', foreignShares: { b: '1', a: '1', c: '' } }];
  const order = ['a', 'b', 'c'];
  const converted = foreignDirectItems(items, payment, order);
  assert.deepEqual(converted[0].shares, { a: 11, b: 10 });
  assert.deepEqual(converted[0].foreignShares, { a: 1, b: 1 });
  assert.throws(() => foreignDirectItems(items, { ...payment, minorAmount: 3 }, order), /합계를 외화 결제 금액/);
});

test('달러 센트로 입력한 여러 항목은 지출 전체에서 한 번만 원 단위 차이를 조정한다', () => {
  const payment = { currency: 'USD', minorAmount: 10, rate: '1310.1', rateDate: '2025-08-18' };
  const items = [{ id: 'drink', mode: 'direct', foreignShares: { b: '0.05' } }, { id: 'meal', mode: 'direct', foreignShares: { a: '0.05' } }];
  const order = ['a', 'b'];
  assert.equal(foreignDirectTotal(items, 'USD'), 10);
  const candidate = { name: '식사', payer: 'a', category: 'meal', amount: '131', foreignPayment: payment, items: foreignDirectItems(items, payment, order) };
  validateExpenseDraft(candidate, order);
  const saved = JSON.parse(JSON.stringify(normalizeExpense(candidate)));
  assert.deepEqual(saved.items.map(item => item.amount), [65, 66]);
  assert.deepEqual(allocations(saved, order), { a: 66, b: 65 });
  const reopened = seedForeignShares(saved.items, 'USD', 10);
  assert.deepEqual(reopened.map(item => item.foreignShares), [{ b: '0.05' }, { a: '0.05' }]);
  assert.match(describeExpense(saved, order.map(id => ({ id, name: id }))).items[0], /b \$0\.05 → 65원/);
});

test('이전에 원화로 입력한 외화 지출의 분담액은 다시 저장해도 그대로 유지된다', () => {
  const payment = { currency: 'JPY', minorAmount: 1000, rate: '9.5' };
  const previous = { amount: 9500, foreignPayment: payment, items: [{ id: 'meal', mode: 'direct', shares: { a: 6001, b: 3499 } }] };
  const draft = seedForeignShares(previous.items, 'JPY', 1000);
  assert.deepEqual(draft[0].foreignShares, { a: '632', b: '368' });
  assert.deepEqual(foreignDirectItems(draft, payment, ['a', 'b'], previous)[0].shares, previous.items[0].shares);
  draft[0].foreignShares = { a: '600', b: '400' };
  assert.deepEqual(foreignDirectItems(draft, payment, ['a', 'b'], previous)[0].shares, { a: 5700, b: 3800 });
});

test('공개 API 조회는 결제일과 통화만 보내고 직전 고시일을 보관한다', async () => {
  const signal = new AbortController().signal;
  const fetchRate = async (url, options) => {
    assert.equal(url, 'https://api.frankfurter.dev/v2/providers/ecb/rate/jpy/krw?date=2025-08-16');
    assert.equal(options.signal, signal);
    return { ok: true, json: async () => ({ base: 'JPY', quote: 'KRW', date: '2025-08-15', rate: 9.4489 }) };
  };
  assert.deepEqual(await loadTravelRate('JPY', '2025-08-16', { signal, fetchRate }), { currency: 'JPY', rate: '9.4489', rateDate: '2025-08-15' });
  const laterRate = async () => ({ ok: true, json: async () => ({ base: 'JPY', quote: 'KRW', date: '2025-08-17', rate: 9.45 }) });
  await assert.rejects(loadTravelRate('JPY', '2025-08-16', { fetchRate: laterRate }), /기준 환율/);
  await assert.rejects(loadTravelRate('JPY', '2025-08-16', { fetchRate: async () => ({ ok: false }) }), /불러오지 못했어요/);
});

test('같은 여행의 동일 통화·날짜에 저장된 환율만 재사용한다', () => {
  const foreignPayment = { currency: 'JPY', minorAmount: 6000, rate: '9.4489', rateDate: '2025-08-15' };
  const original = { date: '2025-08-16', foreignPayment };
  assert.equal(savedTravelRate([original], null, 'JPY', '2025-08-16'), foreignPayment);
  assert.equal(savedTravelRate([], original, 'JPY', '2025-08-16'), foreignPayment);
  assert.equal(savedTravelRate([original], original, 'JPY', '2025-08-17'), undefined);
  assert.equal(savedTravelRate([original], original, 'USD', '2025-08-16'), undefined);
});

test('출발 전 결제와 2박 3일 경비를 결제일 기준으로 묶고 통화별 원본과 원화 합계를 보존한다', () => {
  const yen = (date, minorAmount, rate, rateDate = date) => ({ date, amount: convertToWon('JPY', minorAmount, rate), foreignPayment: { currency: 'JPY', minorAmount, rate, rateDate } });
  const expenses = [yen('2025-08-18', 1000, '9.46'), { date: '2025-08-01', amount: 100000 }, yen('2025-08-16', 6000, '9.45','2025-08-15'),
    { date: '2025-08-16', amount: 1200 }, yen('2025-08-17', 2000, '9.45','2025-08-15'),
    { date: '2025-08-17', amount: 15300, foreignPayment: { currency: 'USD', minorAmount: 1100, rate: '1390.9', rateDate: '2025-08-15' } }];
  const sections = travelExpenseSections({ start: '2025-08-16', end: '2025-08-18' }, expenses);
  assert.deepEqual(sections.map(section => [section.title, section.wonTotal, section.foreignTotals]), [
    ['출발 전 결제', 100000n, {}], ['1일차 · 2025-08-16', 57900n, { JPY: 6000n }],
    ['2일차 · 2025-08-17', 34200n, { JPY: 2000n, USD: 1100n }], ['3일차 · 2025-08-18', 9460n, { JPY: 1000n }],
  ]);
  assert.equal(sections[1].rates.JPY.rateDate, '2025-08-15');
  assert.equal(sections.flatMap(section => section.data).length, expenses.length);
});

test('여행의 표시 통화는 설정에서 고르고 옛 여행의 저장 통화도 다시 조회할 수 있다', () => {
  const expenses = [{ foreignPayment: { currency: 'USD' } }, { foreignPayment: { currency: 'JPY' } }];
  assert.deepEqual(travelDisplayCurrencies({ type: '여행', travelCurrency: 'JPY', expenses }), ['KRW', 'JPY']);
  assert.deepEqual(travelDisplayCurrencies({ type: '여행', travelCurrency: 'USD', expenses: [] }), ['KRW', 'USD']);
  assert.deepEqual(travelDisplayCurrencies({ type: '여행', expenses }), ['KRW', 'JPY', 'USD']);
  assert.deepEqual(travelDisplayCurrencies({ type: '모임', expenses }), ['KRW']);
});

test('여행 상세의 엔화 합계는 원래 결제액을 더하고 잔액은 저장된 평균으로 환산한다', () => {
  const expenses = [
    { amount: 925, foreignPayment: { currency: 'JPY', minorAmount: 100 } },
    { amount: 2095, foreignPayment: { currency: 'JPY', minorAmount: 200 } },
    { amount: 302 },
  ];
  const yen = travelAmountDisplay('JPY', travelDisplayRate(expenses, 'JPY'));
  assert.equal(yen.total(expenses.slice(0, 1)), '¥100');
  assert.equal(yen.total(expenses), '¥330');
  assert.equal(yen.format(-1510), '¥150');
  assert.equal(yen.net(expenses[0], -463, 'b'), '¥50');
  const won = travelAmountDisplay('KRW');
  assert.equal(won.total(expenses), '3,322원');
  assert.equal(won.net(expenses[0], -463, 'b'), '463원');
});

test('달러 상세는 저장된 센트 분할과 환율 대기 상태를 정확히 표시한다', () => {
  const expense = { amount: 131, payer: 'a', foreignPayment: { currency: 'USD', minorAmount: 10 }, items: [
    { mode: 'direct', foreignShares: { a: 5 } }, { mode: 'direct', foreignShares: { b: 5 } },
  ] };
  const dollars = travelAmountDisplay('USD', travelDisplayRate([expense], 'USD'));
  assert.equal(dollars.total([expense]), '$0.10');
  assert.equal(dollars.net(expense, 65, 'a'), '$0.05');
  assert.equal(dollars.net(expense, -65, 'b'), '$0.05');
  const unequal={...expense,items:[{mode:'direct',foreignShares:{a:2,b:8}}]};
  assert.equal(dollars.share(unequal,26,'a'),'$0.02');
  assert.equal(dollars.share(unequal,105,'b'),'$0.08');
  assert.equal(dollars.net(unequal,105,'a'),'$0.08');
  assert.equal(travelAmountDisplay('USD').format(1000), '$—');
  assert.equal(travelAmountDisplay('USD').format(0), '$0.00');
  assert.equal(travelAmountDisplay('USD', null, '1250').format(1000), '$0.80');
});
