const test = require('node:test');
const assert = require('node:assert/strict');
const { settle } = require('../src/features/settlement/utils/settlement');
const { settlementSummary } = require('../src/features/settlement/utils/settlement-summary');
const { wonDigits, formatWonDigits } = require('../src/shared/utils/won');

test('공유문은 지출별 분담과 남은 송금만 표시한다', () => {
  const people = [{ id: 'a', name: '민지' }, { id: 'b', name: '현우' }, { id: 'c', name: '소라' }];
  const expenses = [
    { name: '저녁', date: '2026-11-29', payer: 'a', amount: 18000, items: [
      { name: '우동', amount: 6000, people: ['a'] },
      { name: '튀김', amount: 12000, people: ['b', 'c'] },
    ] },
    { name: '커피', date: '2026-11-29', payer: 'c', amount: 4000, sponsored: true },
  ];
  const payments = [{ from: 'b', to: 'a', amount: 6000 }];
  const { transfers } = settle(people, expenses, payments);
  const text = settlementSummary({ name: '저녁 모임', people, expenses, payments }, transfers);
  assert.match(text, /저녁 · 민지 결제 18,000원/);
  assert.match(text, /튀김 12,000원 · 현우 6,000원, 소라 6,000원/);
  assert.match(text, /소라 전액 부담 · 다른 사람에게 청구 없음/);
  assert.equal(text.split('보낼 금액\n')[1], '소라 → 민지 6,000원');
  assert.doesNotMatch(text, /확인된 송금|현우 → 민지/);
});

test('원화 입력은 포맷된 붙여넣기를 허용하고 문자·소수·음수를 거부한다', () => {
  assert.equal(formatWonDigits(wonDigits('18000')), '18,000');
  assert.equal(wonDigits('18,000원'), '18000');
  assert.equal(wonDigits(''), '');
  for (const input of ['18a', '-100', '18.50', '1e3', '9007199254740992']) {
    assert.equal(wonDigits(input), null, input);
  }
});
