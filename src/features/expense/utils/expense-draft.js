const number = value => /^\d+$/.test(String(value)) ? Number(value) : NaN;
const { itemAllocations } = require('../../settlement/utils/settlement');
const { validateRatios } = require('./ratio-split');
const { alcoholCategoryId, expenseCategory } = require('./expense-categories');

const expenseError = (field, message) => Object.assign(Error(message), { field });

function directShares(item) {
  return Object.fromEntries(Object.entries(item.shares || {})
    .filter(([, value]) => String(value).trim() !== '')
    .map(([id, value]) => [id, number(value)]));
}

function sumShares(shares) {
  const total = Object.values(shares).reduce((sum, value) => sum + value, 0);
  return Number.isSafeInteger(total) ? total : NaN;
}

function directItemTotal(item) {
  return sumShares(directShares(item));
}

// null means this draft uses another split mode; NaN retains invalid/overflow feedback.
function directExpenseTotal(draft) {
  if (draft.sponsored || !draft.items.length || draft.items.some(item => item.mode !== 'direct')) return null;
  const totals = draft.items.map(directItemTotal);
  const total = totals.reduce((sum, amount) => sum + amount, 0);
  return totals.every(Number.isSafeInteger) && Number.isSafeInteger(total) ? total : NaN;
}

function syncDirectTotal(draft, preserveEnteredAmount = false) {
  const total = directExpenseTotal(draft);
  if (preserveEnteredAmount || total === null || !Number.isSafeInteger(total)) return draft;
  return { ...draft, amount: String(total) };
}

function splitExpenseTotal(draft) {
  if (draft.sponsored || draft.splitMode !== 'segments') return directExpenseTotal(draft);
  const values = draft.items.map(item => String(item.amount).trim() === '' ? 0 : number(item.amount));
  const total = values.reduce((sum, value) => sum + value, 0);
  return values.every(Number.isSafeInteger) && Number.isSafeInteger(total) ? total : NaN;
}
function syncSplitTotal(draft, preserveEnteredAmount = false) {
  const total = splitExpenseTotal(draft);
  return preserveEnteredAmount || total === null || !Number.isSafeInteger(total) ? draft : { ...draft, amount: String(total) };
}

function alcoholSplitItems(draft, total) {
  if (draft.category !== alcoholCategoryId) throw expenseError('category', '술자리 카테고리에서 술값 제외를 사용할 수 있어요.');
  const [shared, alcohol] = draft.items;
  const alcoholAmount = number(alcohol?.amount);
  if (!Number.isSafeInteger(alcoholAmount) || alcoholAmount <= 0) throw expenseError('alcoholAmount', '술값을 0원보다 큰 정수로 입력해 주세요.');
  if (!Number.isSafeInteger(total) || alcoholAmount > total) throw expenseError('alcoholAmount', '술값은 총 결제 금액 이하여야 해요.');
  const people = shared?.people || [];
  const exempt = alcohol.exempt || [];
  if (!people.length) throw expenseError('alcoholPeople', '함께 나눌 멤버를 한 명 이상 선택해 주세요.');
  if (!exempt.length) throw expenseError('alcoholMembers', '술을 마시지 않은 멤버를 선택해 주세요.');
  if (new Set(exempt).size !== exempt.length || exempt.some(id => !people.includes(id))) throw expenseError('alcoholMembers', '술을 마시지 않은 멤버는 함께 나눌 멤버 중에서 선택해 주세요.');
  if (people.every(id => exempt.includes(id))) throw expenseError('alcoholMembers', '술값을 나눌 멤버가 한 명 이상 있어야 해요.');
  return [
    { id: shared.id, name: '공동 비용', mode: 'equal', amount: total - alcoholAmount, people, shares: {} },
    { id: alcohol.id, name: '술값', mode: 'equal', amount: alcoholAmount, people, exempt, shares: {} },
  ];
}

function normalizeExpense(draft) {
  const amount = number(draft.amount);
  const items = draft.splitMode === 'alcohol' && !draft.sponsored ? alcoholSplitItems(draft, amount) : draft.items;
  return {
    ...draft,
    name: draft.name.trim(),
    amount,
    items: items.map(item => {
      const shares = directShares(item);
      return {
        ...item,
        amount: item.mode === 'direct' ? sumShares(shares) : number(item.amount),
        shares,
      };
    }),
  };
}

function directItems(items, order) {
  return items.map(item => {
    if (item.mode === 'direct') return item;
    let shares = {};
    try { shares = itemAllocations({ ...item, amount: number(item.amount) }, order); } catch {}
    return { ...item, mode: 'direct', shares };
  });
}

function validateExpenseDraft(draft, order) {
  if (!draft.name.trim()) throw expenseError('name', '지출 이름을 입력해 주세요.');
  const amount = number(draft.amount);
  if (String(draft.amount).trim() === '') throw expenseError('amount', '총 결제 금액을 입력해 주세요.');
  if (!Number.isSafeInteger(amount) || amount <= 0) throw expenseError('amount', '총 결제 금액은 0원보다 큰 정수로 입력해 주세요.');
  if (!expenseCategory(draft.category).id) throw expenseError('category', '카테고리를 선택해 주세요.');
  if (!order.includes(draft.payer)) throw expenseError('payer', '결제한 멤버를 선택해 주세요.');
  if (draft.sponsored) return;
  if (draft.splitMode === 'alcohol') {
    alcoholSplitItems(draft, amount).forEach(item => itemAllocations(item, order));
    return;
  }
  if (!draft.items.length) throw expenseError('split', '메뉴 또는 분배 항목을 추가해 주세요.');
  draft.items.forEach((item, index) => {
    const label = item.name?.trim() || `항목 ${index + 1}`;
    if (item.mode === 'direct') {
      const shares = directShares(item);
      if (!Object.keys(shares).length) throw expenseError('split', `${label}의 멤버별 부담액을 입력해 주세요.`);
      if (Object.values(shares).some(value => !Number.isSafeInteger(value) || value < 0)) throw expenseError('split', `${label}의 부담액을 올바른 정수로 입력해 주세요.`);
    } else if (item.mode === 'ratio') {
      if (!Number.isSafeInteger(number(item.amount)) || number(item.amount) < 0) throw expenseError('split', `${label}의 금액을 올바른 원 단위 정수로 입력해 주세요.`);
      try { validateRatios(item.ratios, item.people || [], order); }
      catch (error) { throw expenseError('ratio', error.message); }
    } else {
      if (String(item.amount).trim() === '') throw expenseError('split', `${label}의 금액을 입력해 주세요.`);
      if (!(item.people || []).some(id => !(item.exempt || []).includes(id))) throw expenseError('split', `${label}에서 함께 나눌 멤버를 한 명 이상 선택해 주세요.`);
    }
  });
}

module.exports = { normalizeExpense, directItemTotal, directExpenseTotal, syncDirectTotal, splitExpenseTotal, syncSplitTotal, directItems, validateExpenseDraft, expenseError };
