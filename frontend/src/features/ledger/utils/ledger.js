const { expenseCategories } = require('../../expense/utils/expense-categories');
const { validDateKey } = require('../../../shared/utils/calendar-dates');
const { wonDigits } = require('../../../shared/utils/won');

const spendingCategories = expenseCategories;
const incomeCategories = [
  {id:'salary',label:'급여',icon:'briefcase-outline'},
  {id:'bonus',label:'상여·부수입',icon:'cash-outline'},
  {id:'allowance',label:'용돈',icon:'gift-outline'},
  {id:'other_income',label:'기타 수입',icon:'ellipsis-horizontal-outline'},
];
const ledgerCategories = (kind,custom=[],current='') => [...(kind === 'income' ? incomeCategories : spendingCategories),...custom.filter(item=>item.kind===kind&&(!item.archived||item.id===current)).map(item=>({...item,icon:'pricetag-outline'}))];
const ledgerCategory = (kind, id,custom=[]) => ledgerCategories(kind,custom,id).find(item => item.id === id);
const ledgerToday = (now = new Date()) => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);

function ledgerPayload(draft, today,custom=[]) {
  const errors = {};
  if (!['expense','income'].includes(draft.kind)) errors.kind = '수입 또는 지출을 선택해 주세요.';
  const digits = typeof draft.amount === 'string' ? wonDigits(draft.amount) : null;
  if (!digits || !Number.isSafeInteger(Number(digits)) || Number(digits) < 1) errors.amount = '금액은 1원 이상의 정수로 입력해 주세요.';
  if (!ledgerCategory(draft.kind, draft.category,custom)) errors.category = '카테고리를 선택해 주세요.';
  if (!validDateKey(draft.date) || draft.date < '1900-01-01' || draft.date > today) errors.date = '날짜는 1900년부터 오늘까지 선택해 주세요.';
  if (!draft.title?.trim() || draft.title.trim().length > 100) errors.title = '내역 이름을 100자 이내로 입력해 주세요.';
  if ((draft.memo || '').trim().length > 500) errors.memo = '메모는 500자까지 입력할 수 있어요.';
  return {errors, value:Object.keys(errors).length ? null : {...draft, amount:Number(digits), title:draft.title.trim(), memo:(draft.memo || '').trim()}};
}

function ledgerSummary(entries,custom=[]) {
  let expense = 0n, income = 0n;
  const categories = new Map();
  for (const entry of entries) {
    if (!Number.isSafeInteger(entry.amount) || entry.amount < 1 || !['income','expense'].includes(entry.kind)) throw Error('기록의 금액을 확인해 주세요.');
    const amount = BigInt(entry.amount);
    if (entry.kind === 'income') income += amount;
    else {
      expense += amount;
      categories.set(entry.category, (categories.get(entry.category) || 0n) + amount);
    }
  }
  return {expense, income, net:income - expense,
    categories:[...categories].map(([id, amount]) => ({id, amount, label:ledgerCategory('expense', id,custom)?.label || '미분류'}))
      .sort((a,b) => a.amount > b.amount ? -1 : a.amount < b.amount ? 1 : a.id.localeCompare(b.id))};
}

function shiftLedgerMonth(month, offset) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error('조회할 월을 확인해 주세요.');
  const [year, number] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, number - 1 + offset, 1));
  return date.toISOString().slice(0,7);
}

module.exports = {ledgerCategories, ledgerCategory, ledgerToday, ledgerPayload, ledgerSummary, shiftLedgerMonth};
