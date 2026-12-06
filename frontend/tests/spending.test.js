const test = require('node:test');
const assert = require('node:assert/strict');
const { linkedSpendingMember, spendingMemberId, setSpendingMember, spendingRecords, spendingPeriod, filterSpending, spendingSummary, closedSpendingGroups, spendingTrend, groupSpendingBreakdowns } = require('../src/features/spending/utils/spending');
const userId = 'user-a', self = { id: 'self:user-a', name: '나', userId };
const members = [self, { id: 'b', name: '친구' }, { id: 'c', name: '다른 친구' }];
const receipt = (id, amount, date = '2026-12-02', extra = {}) => ({ id, name: id, amount, date, payer: self.id,
  category: 'meal', items: [{ mode: 'equal', amount, people: [self.id, 'b'] }], ...extra });
const group = (id, expenses, extra = {}) => ({ id, name: id, people: members, expenses, closed: false, payments: [], revisions: [], ...extra });

test('내 계정과 연결된 멤버를 찾으며 이름이나 첫 멤버로 추정하지 않는다', () => {
  assert.equal(spendingMemberId(group('new', []), userId), self.id);
  assert.equal(spendingMemberId(group('new', [], { people: [...members].reverse() }), userId), self.id);
  const legacy = group('old', [], { people: [{ id: 'first', name: '나' }, { id: 'second', name: '나' }] });
  assert.equal(spendingMemberId(legacy, userId), null);
  assert.equal(spendingMemberId(group('new', []), 'another-account'), null);
  assert.equal(spendingMemberId(group('new', []), undefined), null);
});

test('공유 모임은 서버에서 연결한 내 멤버로 계산하고 임의 연결을 허용하지 않는다', () => {
  const shared = group('shared:one', [receipt('dinner', 10000)], { readOnly: true, sharing: { role: 'member', memberId: 'b' } });
  assert.equal(linkedSpendingMember(shared, userId), 'b');
  assert.equal(spendingRecords([shared], userId).records[0].amount, 5000);
  assert.equal(spendingRecords([shared], userId).records[0].paid, 0);
  assert.throws(() => setSpendingMember(shared, userId, 'c'), /관리/);
  const invalid = { ...shared, sharing: { role: 'member', memberId: 'missing' } };
  assert.equal(spendingMemberId(invalid, userId), null);
});

test('과거 모임의 내 멤버를 지정해도 지출·정산·종료 상태와 원본은 바꾸지 않는다', () => {
  const legacy = group('old', [], { people: members.slice(1), closed: true, payments: [{ from: 'b', to: 'c', amount: 5000 }] });
  const before = JSON.stringify(legacy);
  const mapped = setSpendingMember(legacy, userId, 'b');
  assert.equal(JSON.stringify(legacy), before);
  assert.equal(mapped.closed, true);
  assert.deepEqual(mapped.payments, legacy.payments);
  assert.equal(spendingMemberId(JSON.parse(JSON.stringify(mapped)), userId), 'b');
  assert.equal(spendingMemberId(mapped, 'another-account'), null);
  assert.throws(() => setSpendingMember(legacy, userId, 'missing'), /선택/);
  assert.throws(() => setSpendingMember(group('new', []), userId, 'b'), /연결/);
  assert.equal(spendingMemberId({ ...mapped, people: [{ id: 'c', name: '친구' }] }, userId), null);
});

test('균등·금액·비율 분배의 내 부담액과 내가 결제한 금액을 구분한다', () => {
  const expenses = [receipt('equal', 10001), receipt('direct', 10000, '2026-12-02', { payer: 'b', items: [{ mode: 'direct', amount: 10000, shares: { [self.id]: 3000, b: 7000 } }] }),
    receipt('ratio', 100001, '2026-12-02', { items: [{ mode: 'ratio', amount: 100001, people: members.map(p => p.id), ratios: { [self.id]: '50', b: '30', c: '20' } }] })];
  const { records } = spendingRecords([group('one', expenses)], userId);
  assert.deepEqual(Object.fromEntries(records.map(record => [record.expenseId, [record.amount, record.paid]])), { direct: [3000, 0], equal: [5001, 10001], ratio: [50001, 100001] });
});

test('내가 살게는 결제자 부담만 집계하고 내 부담도 결제도 없는 지출은 제외한다', () => {
  const { records } = spendingRecords([group('one', [receipt('my-gift', 10000, '2026-12-01', { sponsored: true }), receipt('their-gift', 20000, '2026-12-01', { sponsored: true, payer: 'b' }), receipt('not-involved', 5000, '2026-12-01', { payer: 'b', items: [{ amount: 5000, people: ['b', 'c'] }] })])], userId);
  assert.equal(records.length, 1);
  assert.equal(records[0].amount, 10000); assert.equal(records[0].paid, 10000);
});

test('모임 총지출은 내 부담이 없는 지출도 포함하고 결제·정산 사본을 중복 합산하지 않는다',()=>{
  const shared=receipt('shared',10000);
  const event=group('one',[shared,
    receipt('gift',20000,'2026-12-02',{payer:'b',sponsored:true}),
    receipt('their-taxi',5000,'2026-12-02',{payer:'b',items:[{mode:'equal',amount:5000,people:['b','c']}]}),
    receipt('paid-only',6000,'2026-12-02',{items:[{mode:'direct',amount:6000,shares:{b:6000}}]})
  ],{payments:[{from:'b',to:self.id,amount:5000}],revisions:[{expenses:[shared]}],closed:true});
  const before=JSON.stringify(event),source=spendingRecords([event],userId);
  const summary=spendingSummary(source.records,spendingPeriod('month','2026-12-02'),{},source.groupRecords);
  assert.equal(source.records.length,2);
  assert.equal(source.groupRecords.length,4);
  assert.equal(summary.amount,5000);
  assert.equal(summary.paid,16000);
  assert.equal(summary.groups[0].total,41000);
  assert.equal(summary.groups[0].amount,5000);
  assert.equal(JSON.stringify(event),before);
});

test('모임 총지출에도 동일한 기간·카테고리·모임 필터를 적용하고 내 사용이 0원인 모임도 표시한다',()=>{
  const events=[group('one',[
    receipt('older',10000,'2026-11-30'),
    receipt('meal',20000,'2026-12-01'),
    receipt('their-cafe',6000,'2026-12-02',{category:'cafe',payer:'b',sponsored:true}),
    receipt('future-cafe',9000,'2026-12-03',{category:'cafe'})
  ]),group('two',[receipt('other',4000,'2026-12-02',{category:'cafe'})])];
  const source=spendingRecords(events,userId),range=spendingPeriod('month','2026-12-02');
  const summary=spendingSummary(source.records,range,{eventId:'one',categoryId:'cafe'},source.groupRecords);
  assert.equal(summary.amount,0);
  assert.equal(summary.records.length,0);
  assert.deepEqual(summary.groups.map(row=>[row.id,row.amount,row.total]),[['one',0,6000]]);
  const full=spendingSummary(source.records,range,{eventId:'one'},source.groupRecords);
  assert.equal(full.amount,10000);
  assert.equal(full.groups[0].total,26000);
});

test('개인 사용금액과 모임 총지출은 서로 다른 금액과 순서의 독립 통계로 만든다',()=>{
  const source=spendingRecords([
    group('personal-high',[receipt('my-gift',30000,'2026-12-02',{sponsored:true})]),
    group('group-high',[receipt('their-gift',100000,'2026-12-02',{payer:'b',sponsored:true}),receipt('shared',10000)])
  ],userId);
  const summary=spendingSummary(source.records,spendingPeriod('month','2026-12-02'),{},source.groupRecords);
  const before=JSON.stringify(summary.groups);
  const charts=groupSpendingBreakdowns(summary.groups);
  assert.deepEqual(charts.personal.map(row=>[row.id,row.amount]),[['personal-high',30000],['group-high',5000]]);
  assert.deepEqual(charts.total.map(row=>[row.id,row.amount]),[['group-high',110000],['personal-high',30000]]);
  assert.equal(JSON.stringify(summary.groups),before);
  charts.personal[0].amount=0;
  assert.equal(charts.total.find(row=>row.id==='personal-high').amount,30000);
});

test('잘못된 지출과 미연결 모임을 모임 총지출에서도 제외하고 합계 범위 초과를 막는다',()=>{
  const invalid=receipt('bad',9999);invalid.items[0].amount=10000;
  const source=spendingRecords([group('one',[invalid,receipt('good',10000)]),group('unknown',[receipt('hidden',20000)],{people:members.slice(1)})],userId);
  const range=spendingPeriod('all','2026-12-02');
  const summary=spendingSummary(source.records,range,{},source.groupRecords);
  assert.equal(summary.groups.length,1);
  assert.equal(summary.groups[0].total,10000);
  assert.equal(source.issues.length,1);
  assert.equal(source.missingGroups.length,1);
  const huge=spendingRecords([group('huge',[1,2].map(id=>receipt(String(id),Number.MAX_SAFE_INTEGER,'2026-12-02',{payer:'b',sponsored:true})))],userId);
  assert.throws(()=>spendingSummary(huge.records,range,{},huge.groupRecords),/너무 커/);
});

test('내 부담은 0원이지만 대신 결제한 지출은 결제액으로 별도 집계한다', () => {
  const event = group('paid-only', [receipt('pay-for-friend', 10000, '2026-12-02', { items: [{ mode: 'direct', amount: 10000, shares: { b: 10000 } }] })]);
  const summary = spendingSummary(spendingRecords([event], userId).records, spendingPeriod('month', '2026-12-02'));
  assert.equal(summary.amount, 0); assert.equal(summary.paid, 10000); assert.equal(summary.count, 1);
  assert.equal(summary.categories[0].percentage, 0);
});

test('정산 송금과 정산 이력 사본은 소비에 중복 합산하지 않는다', () => {
  const expense = receipt('one', 10000);
  const event = group('settled', [expense], { closed: true, payments: [{ from: 'b', to: self.id, amount: 5000 }], revisions: [{ expenses: [expense] }] });
  const source = spendingRecords([event], userId);
  assert.equal(source.records.length, 1);
  assert.equal(source.records[0].amount, 5000);
  assert.equal(source.records[0].editable, false);
});

test('미분류와 알 수 없는 카테고리는 누락 없이 미분류로 집계한다', () => {
  const source = spendingRecords([group('one', [receipt('none', 10000, '2026-12-01', { category: undefined }), receipt('unknown', 20000, '2026-12-01', { category: 'retired' })])], userId);
  const summary = spendingSummary(source.records, spendingPeriod('all', '2026-12-02'));
  assert.deepEqual(summary.categories.map(category => [category.id, category.amount, category.percentage]), [['uncategorized', 15000, 100]]);
});

test('본인 미연결 모임과 잘못된 지출은 이유를 남겨 조용히 오집계하지 않는다', () => {
  const unknown = group('legacy', [receipt('one', 10000)], { people: members.slice(1) });
  const invalid = group('invalid', [receipt('wrong-date', 10000, '2026-02-30'), receipt('wrong-total', 9999), receipt('good', 10000)]);
  invalid.expenses[1].items[0].amount = 10000;
  const before = JSON.stringify([unknown, invalid]);
  const source = spendingRecords([unknown, invalid], userId);
  assert.deepEqual(source.missingGroups.map(event => event.id), ['legacy']);
  assert.equal(source.issues.length, 2); assert.equal(source.records.length, 1);
  assert.ok(source.issues.every(issue => issue.reason));
  assert.equal(JSON.stringify([unknown, invalid]), before);
});

test('이번 달은 오늘까지, 비교는 지난달 같은 날짜까지 집계한다', () => {
  const range = spendingPeriod('month', '2026-12-02');
  assert.deepEqual(range, { start: '2026-12-01', end: '2026-12-02', label: '이번 달', comparison: { start: '2026-11-01', end: '2026-11-02', label: '지난달 같은 기간' } });
  assert.equal(spendingPeriod('month', '2026-03-31').comparison.end, '2026-02-28');
  assert.equal(spendingPeriod('month', '2024-03-31').comparison.end, '2024-02-29');
});

test('연말·연초 및 윤년의 지난달·올해·전체 기간을 정확히 선택한다', () => {
  const january = spendingPeriod('lastMonth', '2026-01-02');
  assert.equal(january.start, '2025-12-01'); assert.equal(january.end, '2025-12-31');
  assert.equal(january.comparison.start, '2025-11-01');
  assert.equal(spendingPeriod('year', '2024-02-29').comparison.end, '2023-02-28');
  assert.deepEqual(spendingPeriod('all', '2026-12-02'), { start: '', end: '2026-12-02', label: '전체 기간', comparison: null });
});

test('직접 선택한 기간은 양끝 날짜를 포함하고 동일 일수의 직전 기간과 비교한다', () => {
  const range = spendingPeriod('custom', '2026-12-02', { start: '2026-11-28', end: '2026-12-02' });
  assert.equal(range.comparison.start, '2026-11-23'); assert.equal(range.comparison.end, '2026-11-27');
  for (const custom of [{ start: '2026-12-02', end: '2026-12-01' }, { start: '', end: '2026-12-02' }, { start: '2026-02-30', end: '2026-12-02' }, { start: '2026-12-01', end: '2026-12-03' }]) assert.throws(() => spendingPeriod('custom', '2026-12-02', custom));
});

test('기간·모임·카테고리 필터가 합계와 상세 목록에 일관되게 적용된다', () => {
  const source = spendingRecords([group('one', [receipt('early', 10000, '2026-11-30'), receipt('meal', 20000, '2026-12-01'), receipt('cafe', 6000, '2026-12-02', { category: 'cafe' }), receipt('future', 100000, '2026-12-03')]), group('two', [receipt('travel', 4000, '2026-12-02', { category: 'transport' })])], userId);
  const range = spendingPeriod('month', '2026-12-02');
  const summary = spendingSummary(source.records, range);
  assert.equal(summary.amount, 15000); assert.equal(summary.paid, 30000); assert.equal(summary.count, 3); assert.equal(summary.groupCount, 2);
  assert.equal(summary.categories.reduce((sum, category) => sum + category.amount, 0), summary.amount);
  assert.equal(summary.groups.reduce((sum, event) => sum + event.amount, 0), summary.amount);
  assert.deepEqual(summary.records.map(record => record.expenseId), ['cafe', 'travel', 'meal']);
  const cafe = spendingSummary(source.records, range, { eventId: 'one', categoryId: 'cafe' });
  assert.equal(cafe.amount, 3000); assert.equal(cafe.count, 1); assert.equal(cafe.categories[0].percentage, 100);
  assert.equal(filterSpending(source.records, range, { eventId: 'missing' }).length, 0);
});

test('상세 내역은 필터에 맞는 종료 모임의 지출만 모임별로 묶는다', () => {
  const active = group('active', [receipt('active-meal', 10000)]);
  const first = group('first', [
    receipt('newer', 12000),
    receipt('older', 8000, '2026-12-01'),
    receipt('last-month', 20000, '2026-11-30'),
    receipt('cafe', 4000, '2026-12-02', { category: 'cafe' }),
  ], { name: '저녁 모임', closed: true });
  const second = group('second', [receipt('second-meal', 6000, '2026-12-01')], { name: first.name, closed: true });
  const events = [active, first, second];
  const records = spendingRecords(events, userId).records;
  const summary = spendingSummary(records, spendingPeriod('month', '2026-12-02'), { categoryId: 'meal' });
  const grouped = closedSpendingGroups(summary.records, events);

  assert.equal(summary.count, 4);
  assert.deepEqual(grouped.map(item => [item.id, item.amount, item.records.map(record => record.expenseId)]), [
    ['first', 10000, ['newer', 'older']],
    ['second', 3000, ['second-meal']],
  ]);
  assert.deepEqual(closedSpendingGroups(summary.records, [{ ...active, closed: true }, first, second]).map(item => item.id),
    ['active', 'first', 'second']);
});

test('월별 추이는 최근 달부터 6개월을 표시하고 빈 달도 0원으로 채운다', () => {
  const records = spendingRecords([group('one', [receipt('jan', 10000, '2026-01-01'), receipt('jun', 6000, '2026-06-02'), receipt('after-end', 9000, '2026-06-03')])], userId).records;
  const months = spendingTrend(records, '2026-06-02');
  assert.deepEqual(months.map(month => month.month), ['2026-06', '2026-05', '2026-04', '2026-03', '2026-02', '2026-01']);
  assert.deepEqual(months.map(month => month.amount), [3000, 0, 0, 0, 0, 5000]);
  assert.deepEqual(spendingTrend([], '2026-02-02').map(month => month.month),
    ['2026-02', '2026-01', '2025-12', '2025-11', '2025-10', '2025-09']);
  assert.equal(spendingTrend(records, '2026-06-02', { categoryId: 'cafe' }).reduce((sum, month) => sum + month.amount, 0), 0);
});

test('지출 수정·삭제와 과거 모임 연결을 다시 집계하면 즉시 반영한다', () => {
  const event = group('old', [receipt('one', 10000)], { people: [{ id: 'b', name: '친구' }, self], spendingMember: undefined });
  assert.equal(spendingRecords([event], userId).records[0].amount, 5000);
  const changed = { ...event, expenses: [receipt('one', 20000)] };
  assert.equal(spendingRecords([changed], userId).records[0].amount, 10000);
  assert.equal(spendingRecords([{ ...changed, expenses: [] }], userId).records.length, 0);
  const legacy = group('legacy', [{ id: 'old', name: 'old', date: '2026-12-02', amount: 10000, payer: 'b', items: [{ amount: 10000, people: ['b', 'c'] }] }], { people: members.slice(1) });
  assert.equal(spendingRecords([legacy], userId).missingGroups.length, 1);
  assert.equal(spendingRecords([setSpendingMember(legacy, userId, 'b')], userId).records[0].amount, 5000);
});

test('빈 기록은 정상적인 0원 통계이며 안전한 정수 범위 초과는 잘못된 합계를 표시하지 않는다', () => {
  const range = spendingPeriod('all', '2026-12-02');
  assert.deepEqual(spendingSummary([], range), { records: [], amount: 0, paid: 0, count: 0, groupCount: 0, categories: [], groups: [] });
  const records = [1, 2].map(id => ({ key: String(id), date: '2026-12-02', amount: Number.MAX_SAFE_INTEGER, paid: 0, categoryId: 'meal', categoryLabel: '식사', eventId: 'one', eventName: 'one' }));
  assert.throws(() => spendingSummary(records, range), /너무 커/);
});
