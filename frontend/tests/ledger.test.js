const test = require('node:test');
const assert = require('node:assert/strict');
const {ledgerCategories, ledgerPayload, ledgerSummary, shiftLedgerMonth, ledgerToday} = require('../src/features/ledger/utils/ledger');
const draft = (overrides={}) => ({id:'entry-1',expectedRevision:0,kind:'expense',amount:'12000',category:'meal',date:'2026-12-01',title:' 점심 ',memo:' 메모 ',...overrides});

test('개인 가계부 입력은 정수 금액과 실제 발생일 및 수입·지출 카테고리를 검증한다',()=>{
  const result = ledgerPayload(draft(), '2026-12-05');
  assert.deepEqual(result.errors,{});
  assert.equal(result.value.amount,12000);
  assert.equal(result.value.title,'점심');
  assert.equal(result.value.memo,'메모');
  for(const amount of ['0','-1','1.5','1e3','9007199254740992','']) assert.ok(ledgerPayload(draft({amount}),'2026-12-05').errors.amount,amount);
  for(const date of ['2026-02-30','2026-12-06','1899-12-31','2026-1-01']) assert.ok(ledgerPayload(draft({date}),'2026-12-05').errors.date,date);
  assert.ok(ledgerPayload(draft({kind:'income'}),'2026-12-05').errors.category);
  assert.ok(ledgerPayload(draft({kind:'transfer'}),'2026-12-05').errors.kind);
  assert.equal(ledgerPayload(draft({kind:'income',category:'salary'}),'2026-12-05').value.kind,'income');
});

test('개인 수입과 지출은 별도로 합산하고 큰 합계도 정밀도를 잃지 않는다',()=>{
  const entry = (amount,kind='expense',category='meal')=>({amount,kind,category});
  const summary = ledgerSummary([entry(12000),entry(3000,'expense','cafe'),entry(50000,'income','salary')]);
  assert.equal(summary.expense,15000n);
  assert.equal(summary.income,50000n);
  assert.equal(summary.net,35000n);
  assert.deepEqual(summary.categories.map(item=>item.id),['meal','cafe']);
  assert.equal(ledgerSummary([entry(Number.MAX_SAFE_INTEGER),entry(Number.MAX_SAFE_INTEGER)]).expense,18014398509481982n);
  assert.throws(()=>ledgerSummary([entry(1.5)]));
  assert.throws(()=>ledgerSummary([entry(1,'transfer')]));
});

test('월 경계와 카테고리 ID를 안정적으로 유지한다',()=>{
  assert.equal(ledgerToday(new Date('2026-11-30T15:00:00Z')),'2026-12-01');
  assert.equal(ledgerToday(new Date('2026-11-30T14:59:59Z')),'2026-11-30');
  assert.equal(shiftLedgerMonth('2026-01',-1),'2025-12');
  assert.equal(shiftLedgerMonth('2026-12',1),'2027-01');
  assert.equal(shiftLedgerMonth('2024-02',1),'2024-03');
  assert.throws(()=>shiftLedgerMonth('2026-13',1));
  for(const kind of ['income','expense']) {
    const ids = ledgerCategories(kind).map(item=>item.id);
    assert.equal(ids.length,new Set(ids).size);
  }
});
