const test = require('node:test');
const assert = require('node:assert/strict');
const { travelCountries, selectTravelType, selectTravelCountry, travelSettings, travelLabel } = require('../src/features/group/utils/travel-settings');
const { parseForeignAmount, formatForeignAmount, convertToWon, foreignDirectItems, manualTravelRate, savedTravelRate, travelAmountDisplay } = require('../src/features/expense/utils/travel-expenses');
const { loadTravelRate, travelRateProvider } = require('../src/features/expense/api/travel-rates');
const { normalizeExpense } = require('../src/features/expense/utils/expense-draft');
const { allocations } = require('../src/features/settlement/utils/settlement');

test('모임은 여행 설정 없이 유지하고 국내여행은 남아 있는 외화 설정을 저장하지 않는다', () => {
  assert.deepEqual(travelSettings({ type: '모임' }), {});
  const domestic = selectTravelType({ type: '여행', name: '제주', people: ['a'], travelCountry: 'JP', travelCurrency: 'JPY', travelManualRate: '10' }, 'domestic');
  assert.equal(domestic.name, '제주');
  assert.deepEqual(domestic.people, ['a']);
  assert.deepEqual(travelSettings(domestic), { travelType: 'domestic', travelCurrency: 'KRW' });
  assert.equal(travelLabel({ type: '여행' }), '여행');
  assert.equal(travelLabel({ type: '여행', travelType: 'domestic' }), '국내여행');
  assert.throws(() => travelSettings({ type: '여행' }), /국내여행 또는 해외여행/);
});

test('지정한 일곱 나라에 결제 통화와 자동 환율을 지정하고 국가 변경 시 수동 환율을 비운다', () => {
  const expected = { JP: 'JPY', VN: 'VND', CN: 'CNY', US: 'USD', TH: 'THB', PH: 'PHP', TW: 'TWD' };
  assert.equal(travelCountries.length, 8);
  for (const [country, currency] of Object.entries(expected)) {
    const draft = selectTravelCountry({ type: '여행', travelType: 'overseas', travelManualRate: '20', travelRateMode: 'manual' }, country);
    const settings = travelSettings(draft);
    assert.equal(settings.travelCurrency, currency);
    assert.equal(settings.travelRateMode, 'auto');
    assert.equal(draft.travelManualRate, '');
    assert.equal(settings.travelManualRate, undefined);
    assert.match(travelLabel({ type: '여행', ...settings }), /해외여행 · /);
  }
  assert.throws(() => travelSettings({ type: '여행', travelType: 'overseas' }), /나라/);
});

test('다른 나라는 이름·통화·양수 환율을 검증하고 설정을 직렬화한다', () => {
  const form = { ...selectTravelCountry({ type: '여행', travelType: 'overseas' }, 'OTHER'), travelCountryName: ' 프랑스 ', travelCurrency: 'eur', travelManualRate: ' 1500.25 ' };
  const settings = travelSettings(form);
  assert.deepEqual(settings, { travelType: 'overseas', travelCountry: 'OTHER', travelCountryName: '프랑스', travelCurrency: 'EUR', travelRateMode: 'manual', travelManualRate: '1500.25' });
  for (const invalid of [{ travelCountryName: '' }, { travelCountryName: '가'.repeat(81) }, { travelCurrency: 'KRW' }, { travelCurrency: 'E' }, { travelManualRate: '0' }, { travelManualRate: '-1' }, { travelManualRate: 'NaN' }, { travelManualRate: '1.1234567890123' }])
    assert.throws(() => travelSettings({ ...form, ...invalid }));
});

test('7개 통화는 단위별로 입력하고 정밀 환산과 외화 분할 합계를 유지한다', () => {
  for (const [currency, input, minor, rate, won] of [
    ['JPY', '100', 100, '9.5', 950], ['VND', '100000', 100000, '0.055', 5500],
    ['CNY', '10.25', 1025, '200', 2050], ['USD', '10.25', 1025, '1400', 14350],
    ['THB', '10.25', 1025, '40', 410], ['PHP', '10.25', 1025, '25', 256], ['TWD', '10.25', 1025, '45', 461],
  ]) {
    assert.equal(parseForeignAmount(input, currency), minor);
    assert.equal(formatForeignAmount(currency, minor, false), input);
    assert.equal(convertToWon(currency, minor, rate), won);
    const payment = { currency, minorAmount: minor, rate, rateDate: '2026-12-01' };
    const items = foreignDirectItems([{ id: 'meal', mode: 'direct', foreignShares: { a: input } }], payment, ['a', 'b']);
    const expense = normalizeExpense({ name: '식사', amount: String(won), payer: 'a', foreignPayment: payment, items });
    assert.deepEqual(allocations(expense, ['a', 'b']), { a: won, b: 0 });
  }
  assert.equal(parseForeignAmount('1.5', 'VND'), null);
  assert.equal(parseForeignAmount('1.005', 'TWD'), null);
  assert.equal(parseForeignAmount('1.234', 'KWD'), 1234);
  assert.equal(convertToWon('KWD', 1234, '4500'), 5553);
});

test('수동 환율은 결제일별로 적용되고 저장한 원본 환율과 표시 금액을 유지한다', () => {
  const event = { type: '여행', travelType: 'overseas', travelCurrency: 'EUR', travelRateMode: 'manual', travelManualRate: '1500.25' };
  const quote = manualTravelRate(event, 'EUR', '2026-11-01');
  assert.deepEqual(quote, { currency: 'EUR', rate: '1500.25', rateDate: '2026-11-01', source: 'manual' });
  assert.equal(manualTravelRate(event, 'USD', '2026-11-01'), null);
  const expense = JSON.parse(JSON.stringify({ date: '2026-11-01', foreignPayment: { ...quote, minorAmount: 1000 }, amount: 15003 }));
  assert.equal(savedTravelRate([expense], expense, 'EUR', expense.date), expense.foreignPayment);
  assert.equal(travelAmountDisplay('EUR', null, quote.rate).total([expense]), 'EUR 10.00');
});

test('새 해외여행은 전체 공급자 환율을 쓰고 기존 여행은 ECB를 유지한다', async () => {
  assert.equal(travelRateProvider({ type: '여행', travelCurrency: 'JPY' }), 'ecb');
  assert.equal(travelRateProvider({ travelType: 'overseas' }), 'all');
  for (const currency of ['JPY', 'VND', 'CNY', 'USD', 'THB', 'PHP', 'TWD']) {
    const quote = await loadTravelRate(currency, '2026-12-01', { provider: 'all', fetchRate: async url => {
      assert.equal(url, `https://api.frankfurter.dev/v2/rate/${currency.toLowerCase()}/krw?date=2026-12-01`);
      return { ok: true, json: async () => ({ base: currency, quote: 'KRW', date: '2026-11-30', rate: 0.055 }) };
    } });
    assert.equal(quote.source, 'frankfurter');
  }
  await assert.rejects(loadTravelRate('VND', '2026-12-01', { provider: 'all', fetchRate: async () => ({ ok: true, json: async () => ({ base: 'USD', quote: 'KRW', date: '2026-12-01', rate: 1 }) }) }), /기준 환율/);
});
