const test = require('node:test');
const assert = require('node:assert/strict');
const { directItemTotal, directExpenseTotal, syncDirectTotal, normalizeExpense, directItems, validateExpenseDraft, migrateAlcoholDraft, replaceBaseSplitItems, setAlcoholCondition, splitExpenseTotal, createExpenseDraft } = require('../src/features/expense/utils/expense-draft');
const { allocations, settle } = require('../src/features/settlement/utils/settlement');
const { describeExpense } = require('../src/features/settlement/utils/settlement-summary');
const { applyTravelTotal, convertToWon, parseForeignAmount } = require('../src/features/expense/utils/travel-expenses');

test('새 지출은 차수의 과거 참여 상태와 무관하게 모임 전체 멤버에서 선택을 시작한다',()=>{
  const event={people:[{id:'a'},{id:'b'},{id:'c'}],activeRoundId:'old',rounds:[{id:'old',segments:[{id:'snapshot',memberIds:['a','b']}]}],expenses:[]};
  const before=JSON.stringify(event);
  const draft=createExpenseDraft(event,null,{id:'new',itemId:'item',date:'2026-12-04'});
  assert.deepEqual(draft.items[0].people,['a','b','c']);
  assert.equal(draft.roundId,'old');
  const saved=normalizeExpense({...draft,name:'택시',category:'transport',amount:'12000',items:[{...draft.items[0],amount:'12000',people:['b','c']}]});
  assert.deepEqual(allocations(saved,['a','b','c']),{a:0,b:6000,c:6000});
  assert.equal(JSON.stringify(event),before);
  const plain=createExpenseDraft({...event,rounds:undefined,activeRoundId:undefined},null,{id:'plain',itemId:'plain-item',date:'2026-12-04'});
  assert.equal(plain.roundId,undefined);
  assert.deepEqual(plain.items[0].people,['a','b','c']);
});

test('기존 차수·구간 지출을 다시 열어도 연결 정보·부담액·원본을 보존한다',()=>{
  const original={id:'legacy',name:'저녁',payer:'a',amount:90000,roundId:'old',attendanceSegmentId:'joined',splitMode:'segments',items:[
    {id:'first',mode:'equal',amount:60000,people:['a','b']},
    {id:'last',mode:'equal',amount:30000,people:['a','b','c']}
  ]};
  const before=JSON.stringify(original);
  const draft=createExpenseDraft({people:[{id:'a'},{id:'b'},{id:'c'}]},original);
  assert.deepEqual(draft,original);
  assert.deepEqual(allocations(normalizeExpense(draft),['a','b','c']),{a:40000,b:40000,c:10000});
  draft.items[0].people=['a'];
  assert.equal(JSON.stringify(original),before);
});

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
  assert.throws(() => validateExpenseDraft(draft, ['a']), error=>error.field==='amount'&&/총 결제 금액/.test(error.message));
  assert.throws(() => validateExpenseDraft({ ...draft, name: '식사' }, ['a']), /총 결제 금액/);
  assert.throws(() => validateExpenseDraft({ ...draft, name: '식사', category: 'meal', amount: '1000', items: [{ mode: 'direct', shares: {} }] }, ['a']), /멤버별 부담액/);
});

test('화면 순서대로 결제자·분담·이름·카테고리를 안내하고 이름 길이를 검증한다',()=>{
 const value={name:'',payer:'missing',amount:'1000',items:[{amount:'1000',people:[]}]};
 assert.throws(()=>validateExpenseDraft(value,['a']),error=>error.field==='payer');value.payer='a';
 assert.throws(()=>validateExpenseDraft(value,['a']),error=>error.field==='split');value.items[0].people=['a'];
 assert.throws(()=>validateExpenseDraft(value,['a']),error=>error.field==='name');value.name='가'.repeat(101);
 assert.throws(()=>validateExpenseDraft(value,['a']),/100자/);value.name='식사';
 assert.throws(()=>validateExpenseDraft(value,['a']),error=>error.field==='category');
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

test('술값 제외를 추가해도 비율과 원본 항목을 유지하고 공동 비용에만 비율을 적용한다',()=>{
  const ids=['a','b','c'];
  const original={name:'저녁',payer:'a',category:'drinks',amount:'90000',items:[{id:'food',mode:'ratio',people:ids,ratios:{a:'50',b:'30',c:'20'},amount:'90000'}]};
  const before=JSON.stringify(original);
  const enabled=setAlcoholCondition(original,true,{id:'alcohol',amount:'30000'});
  enabled.items[1]={...enabled.items[1],exempt:['a']};
  validateExpenseDraft(enabled,ids);
  const saved=JSON.parse(JSON.stringify(normalizeExpense(enabled)));
  assert.equal(saved.alcoholSplit,true);
  assert.equal(saved.splitMode,undefined);
  assert.equal(saved.items[0].mode,'ratio');
  assert.equal(saved.items[0].amount,60000);
  assert.deepEqual(saved.items[0].ratios,original.items[0].ratios);
  assert.deepEqual(allocations(saved,ids),{a:30000,b:33000,c:27000});
  assert.match(describeExpense(saved,ids.map(id=>({id,name:id}))).items[1],/a 술값 제외/);
  assert.equal(JSON.stringify(original),before);
  const disabled=setAlcoholCondition(saved,false);
  assert.equal(disabled.items[0].mode,'ratio');
  assert.deepEqual(allocations(normalizeExpense(disabled),ids),{a:45000,b:27000,c:18000});
});

test('술값 제외를 켠 상태에서 균등·비율·금액으로 바꿔도 술값과 제외 멤버를 유지한다',()=>{
  const ids=['a','b','c'];
  const original=migrateAlcoholDraft(alcoholDraft({total:'90000',alcohol:'30000',members:ids,exempt:['a']}));
  assert.deepEqual(allocations(normalizeExpense(original),ids),{a:20000,b:35000,c:35000});
  const ratio=replaceBaseSplitItems(original,[{id:'ratio',mode:'ratio',people:ids,ratios:{a:'50',b:'30',c:'20'}}]);
  assert.equal(ratio.alcoholSplit,true);
  assert.deepEqual(ratio.items.at(-1).exempt,['a']);
  assert.deepEqual(allocations(normalizeExpense(ratio),ids),{a:30000,b:33000,c:27000});
  const direct=replaceBaseSplitItems(ratio,directItems(normalizeExpense(ratio).items.slice(0,-1),ids));
  assert.deepEqual(allocations(normalizeExpense(direct),ids),allocations(normalizeExpense(ratio),ids));
  assert.equal(direct.items.at(-1).amount,'30000');
  const equal=replaceBaseSplitItems(direct,[{id:'equal',mode:'equal',people:ids}]);
  assert.deepEqual(allocations(normalizeExpense(equal),ids),{a:20000,b:35000,c:35000});
});

test('금액 분할의 공동 비용 합계에 술값을 한 번만 더하고 총액 불일치를 막는다',()=>{
  const ids=['a','b','c'];
  const draft={name:'저녁',category:'drinks',payer:'a',amount:'',alcoholSplit:true,items:[
    {id:'food',mode:'direct',shares:{a:'10000',b:'20000',c:'30000'}},
    {id:'alcohol',mode:'equal',amount:'30000',exempt:['a']}
  ]};
  const synced=syncDirectTotal(draft);
  assert.equal(synced.amount,'90000');
  validateExpenseDraft(synced,ids);
  assert.deepEqual(allocations(normalizeExpense(synced),ids),{a:10000,b:35000,c:45000});
  assert.throws(()=>validateExpenseDraft({...synced,amount:'100000'},ids),/공동 비용과 술값의 합계/);
  assert.equal(directExpenseTotal({...synced,sponsored:true}),null);
});

test('구간별 공동 비용에도 술값을 추가하고 기존 구간·멤버 구성을 보존한다',()=>{
  const draft={name:'회식',payer:'a',category:'drinks',amount:'90000',splitMode:'segments',alcoholSplit:true,items:[
    {id:'early',name:'합류 전',mode:'equal',amount:'30000',people:['a','b']},
    {id:'late',name:'합류 후',mode:'equal',amount:'30000',people:['a','b','c']},
    {id:'alcohol',mode:'equal',amount:'30000',exempt:['a']}
  ]};
  validateExpenseDraft(draft,['a','b','c']);
  assert.equal(splitExpenseTotal(draft),90000);
  const saved=normalizeExpense(draft);
  assert.deepEqual(saved.items.map(item=>item.id),['early','late','alcohol']);
  assert.deepEqual(allocations(saved,['a','b','c']),{a:25000,b:40000,c:25000});
});

test('과거 술값 제외 기록을 새 조건으로 읽어도 정산 결과와 입력 원본을 바꾸지 않는다',()=>{
  const legacy=JSON.parse(JSON.stringify(normalizeExpense(alcoholDraft()))),before=JSON.stringify(legacy);
  const next=migrateAlcoholDraft(legacy),ids=['a','b','c','d'];
  assert.equal(next.splitMode,undefined);
  assert.equal(next.alcoholSplit,true);
  assert.deepEqual(allocations(normalizeExpense(next),ids),allocations(legacy,ids));
  assert.equal(JSON.stringify(legacy),before);
});

test('외화 원본 총액을 유지하고 환산된 공동 비용과 술값만 원화로 분담한다',()=>{
  const ids=['a','b','c'];
  const payment={currency:'USD',minorAmount:9000,rate:'1000',rateDate:'2026-12-01'};
  const draft=applyTravelTotal({...migrateAlcoholDraft(alcoholDraft({total:'90000',alcohol:'30000',members:ids,exempt:['a']})),foreignPayment:payment},'90000');
  const saved=normalizeExpense(draft);
  assert.deepEqual(saved.foreignPayment,payment);
  assert.deepEqual(allocations(saved,ids),{a:20000,b:35000,c:35000});
  const invalid=replaceBaseSplitItems(draft,[{id:'food',mode:'ratio',people:ids,ratios:{a:'50',b:'30',c:'19'}}]);
  assert.throws(()=>validateExpenseDraft(invalid,ids),{field:'ratio'});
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
