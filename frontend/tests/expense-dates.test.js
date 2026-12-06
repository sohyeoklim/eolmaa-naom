const test=require('node:test'),assert=require('node:assert/strict');
const {expenseDateBounds,initialExpenseDate,validateExpenseDate}=require('../src/features/expense/utils/expense-dates');
const {createExpenseDraft}=require('../src/features/expense/utils/expense-draft');
const trip={type:'여행',start:'2026-12-30',end:'2027-01-02',people:[{id:'a'},{id:'b'}]};

test('new meeting expenses use the meeting date even when entered on a different day',()=>{
 const meeting={...trip,type:'모임',end:trip.start};
 assert.equal(createExpenseDraft(meeting,null,{id:'new',itemId:'item',date:'2026-12-06'}).date,meeting.start);
 assert.deepEqual(expenseDateBounds(meeting),{});
 assert.doesNotThrow(()=>validateExpenseDate(meeting,{date:meeting.start}));
 assert.throws(()=>validateExpenseDate(meeting,{date:'2026-12-06'}),error=>error.field==='date');
});

test('travel drafts start at an allowed day for future, current and past trips',()=>{
 assert.equal(initialExpenseDate(trip,'2026-12-06'),trip.start);
 assert.equal(initialExpenseDate(trip,'2026-12-31'),'2026-12-31');
 assert.equal(initialExpenseDate(trip,'2027-02-01'),trip.end);
 assert.equal(createExpenseDraft(trip,null,{date:'2026-12-06'}).date,trip.start);
 assert.deepEqual(expenseDateBounds(trip),{minDate:trip.start,maxDate:trip.end});
});

test('travel dates accept both schedule boundaries and reject days outside them',()=>{
 for(const date of [trip.start,'2026-12-31','2027-01-01',trip.end])assert.doesNotThrow(()=>validateExpenseDate(trip,{date}));
 for(const date of ['2026-12-29','2027-01-03','2026-02-30',''])assert.throws(()=>validateExpenseDate(trip,{date}),error=>error.field==='date');
 const single={...trip,end:trip.start};
 assert.doesNotThrow(()=>validateExpenseDate(single,{date:single.start}));
 assert.throws(()=>validateExpenseDate(single,{date:'2026-12-31'}),/여행 기간/);
});

test('existing historical dates and expense originals survive editing other fields',()=>{
 const original={id:'old',date:'2026-12-01',items:[]},before=JSON.stringify(original);
 const draft=createExpenseDraft(trip,original);
 assert.equal(draft.date,original.date);assert.notEqual(draft,original);
 assert.doesNotThrow(()=>validateExpenseDate(trip,{...draft,name:'수정'},original));
 assert.throws(()=>validateExpenseDate(trip,{...draft,date:'2026-12-02'},original),/여행 기간/);
 assert.doesNotThrow(()=>validateExpenseDate(trip,{...draft,date:trip.start},original));
 assert.equal(JSON.stringify(original),before);
});

test('latest schedule changes are rechecked before saving a new expense',()=>{
 const candidate={date:trip.end};
 assert.doesNotThrow(()=>validateExpenseDate(trip,candidate));
 assert.throws(()=>validateExpenseDate({...trip,end:'2026-12-31'},candidate),/여행 기간/);
 assert.throws(()=>validateExpenseDate({...trip,end:'2026-12-01'},{date:trip.start}),/여행 일정/);
});
