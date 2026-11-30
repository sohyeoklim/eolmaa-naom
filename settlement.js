// All amounts are whole won; participant order determines remainder allocation.
const money = (n) => Number.isSafeInteger(n) && n >= 0;
function split(amount, ids, order) {
  if (!money(amount) || !ids.length || new Set(ids).size !== ids.length || ids.some(id => !order.includes(id))) throw Error('분배할 금액과 부담자를 확인해 주세요.');
  const sorted = order.filter(id => ids.includes(id));
  const base = Math.floor(amount / sorted.length), rest = amount % sorted.length;
  return Object.fromEntries(sorted.map((id, i) => [id, base + (i < rest ? 1 : 0)]));
}
function itemAllocations(item, order) {
  if (item.mode === 'direct') {
    const shares = item.shares || {};
    if (!Object.keys(shares).length || Object.entries(shares).some(([id, n]) => !order.includes(id) || !money(n))) throw Error('직접 입력한 부담액을 확인해 주세요.');
    if (Object.values(shares).reduce((a, b) => a + b, 0) !== item.amount) throw Error('직접 입력한 부담액의 합계가 항목 금액과 다릅니다.');
    return shares;
  }
  if ((item.exempt || []).some(id => !(item.people || []).includes(id))) throw Error('비용을 빼줄 사람은 함께한 사람 중에서 선택해 주세요.');
  return split(item.amount, (item.people || []).filter(id => !(item.exempt || []).includes(id)), order);
}

function allocations(expense, order) {
  if (!money(expense.amount) || expense.amount === 0 || !order.includes(expense.payer)) throw Error('결제자와 결제 금액을 확인해 주세요.');
  const result = Object.fromEntries(order.map(id => [id, 0]));
  if (expense.sponsored) { result[expense.payer] = expense.amount; return result; }
  if (!expense.items?.length) throw Error('분배 항목을 추가해 주세요.');
  for (const item of expense.items) {
    const shares = itemAllocations(item, order);
    for (const [id, value] of Object.entries(shares)) result[id] += value;
  }
  if (expense.items.some(item => !money(item.amount)) || expense.items.reduce((a, item) => a + item.amount, 0) !== expense.amount) throw Error('항목 금액의 합계가 결제 금액과 다릅니다.');
  if (Object.values(result).some(n => !Number.isSafeInteger(n))) throw Error('금액이 너무 큽니다.');
  return result;
}
function settle(people, expenses, payments = []) {
  const ids = people.map(p => p.id);
  if (new Set(ids).size !== ids.length) throw Error('참여자 정보가 중복되었습니다.');
  const totals = Object.fromEntries(ids.map(id => [id, { paid: 0, owed: 0, balance: 0 }]));
  for (const expense of expenses) {
    const shares = allocations(expense, ids);
    totals[expense.payer].paid += expense.amount;
    for (const id of ids) totals[id].owed += shares[id];
  }
  for (const id of ids) totals[id].balance = totals[id].paid - totals[id].owed;
  for (const p of payments.filter(p => !p.voided)) {
    if (!totals[p.from] || !totals[p.to] || p.from === p.to || !money(p.amount) || !p.amount) throw Error('확인된 송금 기록이 올바르지 않습니다.');
    totals[p.from].balance += p.amount;
    totals[p.to].balance -= p.amount;
  }
  if (ids.some(id => Object.values(totals[id]).some(n => !Number.isSafeInteger(n))) || ids.reduce((sum, id) => sum + totals[id].balance, 0) !== 0) throw Error('정산 금액을 계산할 수 없습니다.');
  const debtors = ids.filter(id => totals[id].balance < 0).map(id => ({ id, value: -totals[id].balance }));
  const creditors = ids.filter(id => totals[id].balance > 0).map(id => ({ id, value: totals[id].balance }));
  const transfers = []; let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].value, creditors[j].value);
    transfers.push({ from: debtors[i].id, to: creditors[j].id, amount });
    debtors[i].value -= amount; creditors[j].value -= amount;
    if (!debtors[i].value) i++; if (!creditors[j].value) j++;
  }
  return { totals, transfers };
}
module.exports = { split, allocations, itemAllocations, settle };
