// All amounts are whole won; participant order determines remainder allocation.
const money = (n) => Number.isSafeInteger(n) && n >= 0;
const { ratioAllocations } = require('../../expense/utils/ratio-split');
function safeAdd(left, right) {
  const total = left + right;
  if (!Number.isSafeInteger(total)) throw Error('금액이 너무 큽니다.');
  return total;
}

function safeWon(value) {
  const amount = Number(value);
  if (!Number.isSafeInteger(amount)) throw Error('금액이 너무 큽니다.');
  return amount;
}

// Keep actual debtor/payer relationships. Both directions of a pair share one net debt.
function addDebt(debts, from, to, amount) {
  if (from === to || amount === 0n) return;
  const next = (debts.get(from).get(to) ?? 0n) + amount;
  debts.get(from).set(to, next);
  debts.get(to).set(from, -next);
}

function findDebtCycle(ids, debts) {
  const finished = new Set();
  const positions = new Map();
  const path = [];
  const frame = id => ({ id, next: 0, targets: ids.filter(to => (debts.get(id).get(to) ?? 0n) > 0n) });
  for (const start of ids) {
    if (finished.has(start)) continue;
    const stack = [frame(start)];
    path.push(start); positions.set(start, 0);
    while (stack.length) {
      const current = stack[stack.length - 1];
      if (current.next === current.targets.length) {
        finished.add(current.id); positions.delete(current.id); path.pop(); stack.pop();
        continue;
      }
      const to = current.targets[current.next++];
      if (positions.has(to)) return path.slice(positions.get(to));
      if (finished.has(to)) continue;
      positions.set(to, path.length); path.push(to); stack.push(frame(to));
    }
  }
  return null;
}

function debtTransfers(ids, debts) {
  // Cancel circular obligations without creating a debt to an unrelated member.
  // This also keeps fully settled records from the previous routing algorithm settled.
  let cycle;
  while ((cycle = findDebtCycle(ids, debts))) {
    const amounts = cycle.map((from, index) => debts.get(from).get(cycle[(index + 1) % cycle.length]));
    const amount = amounts.reduce((min, value) => value < min ? value : min);
    cycle.forEach((from, index) => addDebt(debts, from, cycle[(index + 1) % cycle.length], -amount));
  }
  return ids.flatMap(from => ids.filter(to => (debts.get(from).get(to) ?? 0n) > 0n)
    .map(to => ({ from, to, amount: safeWon(debts.get(from).get(to)) })));
}

function settlementMethod(event) {
  if (Object.prototype.hasOwnProperty.call(event,'settlementMethod')) {
    if (!['net', 'legacy'].includes(event.settlementMethod)) throw Error('정산 방식을 확인해 주세요.');
    return event.settlementMethod;
  }
  const history = (event.payments || []).length || (event.revisions || []).some(value => (value.payments || []).length);
  return event.settlementFinalized || history ? 'legacy' : 'net';
}

// Prefer exact matches, then the largest remaining amounts; ties follow member order.
// This reduces transfers without promising the mathematical minimum for every input.
function netTransfers(ids, balances) {
  const payers=[], receivers=[], result=[];
  ids.forEach((id,index)=>{
    const amount=balances.get(id);
    if(amount<0n)payers.push({id,index,amount:-amount});
    if(amount>0n)receivers.push({id,index,amount});
  });
  const compare=(a,b)=>a.amount===b.amount?a.index-b.index:a.amount>b.amount?-1:1;
  while(payers.length&&receivers.length){
    payers.sort(compare);receivers.sort(compare);
    let from=0,to=0,matched=false;
    for(let i=0;i<payers.length&&!matched;i++)for(let j=0;j<receivers.length;j++)if(payers[i].amount===receivers[j].amount){from=i;to=j;matched=true;break;}
    const amount=payers[from].amount<receivers[to].amount?payers[from].amount:receivers[to].amount;
    result.push({from:payers[from].id,to:receivers[to].id,amount:safeWon(amount)});
    payers[from].amount-=amount;receivers[to].amount-=amount;
    if(!payers[from].amount)payers.splice(from,1);
    if(!receivers[to].amount)receivers.splice(to,1);
  }
  if(payers.length||receivers.length)throw Error('정산 금액을 계산할 수 없습니다.');
  return result;
}

function transferAmounts(transfers, memberId) {
  return transfers.reduce((amounts, transfer) => ({
    receivable: transfer.to === memberId ? safeAdd(amounts.receivable, transfer.amount) : amounts.receivable,
    payable: transfer.from === memberId ? safeAdd(amounts.payable, transfer.amount) : amounts.payable,
  }), { receivable: 0, payable: 0 });
}
function split(amount, ids, order) {
  if (!money(amount) || !ids.length || new Set(ids).size !== ids.length || ids.some(id => !order.includes(id))) throw Error('분배할 금액과 부담자를 확인해 주세요.');
  const sorted = order.filter(id => ids.includes(id));
  const base = Math.floor(amount / sorted.length), rest = amount % sorted.length;
  return Object.fromEntries(sorted.map((id, i) => [id, base + (i < rest ? 1 : 0)]));
}
function itemAllocations(item, order) {
  if (item.mode === 'ratio') return ratioAllocations(item.amount, item.ratios, item.people || [], order);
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
function settle(people, expenses, payments = [], method = 'legacy') {
  if(!['net','legacy'].includes(method))throw Error('정산 방식을 확인해 주세요.');
  const ids = people.map(p => p.id);
  if (new Set(ids).size !== ids.length) throw Error('멤버 정보가 중복되었습니다.');
  const members = new Set(ids);
  const debts = new Map(ids.map(id => [id, new Map()]));
  const totals = Object.fromEntries(ids.map(id => [id, { paid: 0, owed: 0, balance: 0 }]));
  for (const expense of expenses) {
    const shares = allocations(expense, ids);
    totals[expense.payer].paid = safeAdd(totals[expense.payer].paid, expense.amount);
    for (const id of ids) {
      totals[id].owed = safeAdd(totals[id].owed, shares[id]);
      addDebt(debts, id, expense.payer, BigInt(shares[id]));
    }
  }
  // Historical payments can push intermediate balances past the safe number range before offsetting.
  const balances = new Map(ids.map(id => [id, BigInt(totals[id].paid) - BigInt(totals[id].owed)]));
  if(method==='net'){
    // Build one plan from the locked expenses. Confirmations remove its edges, so
    // confirming in a different order never redirects another member's transfer.
    for(const id of ids)debts.get(id).clear();
    for(const transfer of netTransfers(ids,balances))addDebt(debts,transfer.from,transfer.to,BigInt(transfer.amount));
  }
  for (const p of payments) {
    if (p.voided) continue;
    if (!members.has(p.from) || !members.has(p.to) || p.from === p.to || !money(p.amount) || !p.amount) throw Error('확인된 송금 기록이 올바르지 않습니다.');
    const amount = BigInt(p.amount);
    balances.set(p.from, balances.get(p.from) + amount);
    balances.set(p.to, balances.get(p.to) - amount);
    addDebt(debts, p.from, p.to, -amount);
  }
  for (const id of ids) totals[id].balance = safeWon(balances.get(id));
  const transfers = debtTransfers(ids, debts);
  const remaining = new Map(balances);
  for (const transfer of transfers) {
    const amount = BigInt(transfer.amount);
    remaining.set(transfer.from, remaining.get(transfer.from) + amount);
    remaining.set(transfer.to, remaining.get(transfer.to) - amount);
  }
  if (ids.some(id => remaining.get(id) !== 0n)) throw Error('정산 금액을 계산할 수 없습니다.');
  return { totals, transfers };
}
function settleEvent(event) {
  return settle(event.people,event.expenses,event.payments||[],settlementMethod(event));
}
module.exports = { split, allocations, itemAllocations, settle, settleEvent, settlementMethod, transferAmounts };
