const { allocations, itemAllocations } = require('./settlement');
const { formatWonDigits } = require('./won');

const won = amount => `${formatWonDigits(amount)}원`;

function describeExpense(expense, people) {
  const order = people.map(person => person.id);
  const describe = shares => people
    .filter(person => shares[person.id] > 0)
    .map(person => `${person.name} ${won(shares[person.id])}`)
    .join(', ');
  const payer = people.find(person => person.id === expense.payer)?.name;
  const total = describe(allocations(expense, order));
  const items = expense.sponsored ? [] : expense.items;
  return {
    payment: `${payer} 결제 ${won(expense.amount)}`,
    split: expense.sponsored ? `${payer} 전액 부담 · 다른 사람에게 청구 없음` : `부담: ${total}`,
    items: items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => items.length > 1 || !!item.name)
      .map(({ item, index }) => {
        const shares = describe(itemAllocations(item, order));
        const exempt = item.mode === 'direct' ? [] : people.filter(person => item.exempt?.includes(person.id));
        const details = [shares, ...exempt.map(person => `${person.name} 비용 빼주기`)].filter(Boolean);
        return `${item.name || `항목 ${index + 1}`} ${won(item.amount)}${details.length ? ` · ${details.join(', ')}` : ''}`;
      }),
  };
}

function settlementSummary(event, transfers) {
  const name = id => event.people.find(person => person.id === id)?.name;
  const expenses = [...event.expenses].sort((a, b) => a.date.localeCompare(b.date));
  return [
    `[${event.name} 정산]`,
    '',
    '지출 내역',
    ...(expenses.length ? expenses.flatMap(expense => {
      const { payment, split, items } = describeExpense(expense, event.people);
      return [`• ${expense.date} ${expense.name} · ${payment}`, `  ${split}`, ...items.map(item => `  - ${item}`)];
    }) : ['기록된 지출 없음']),
    '',
    '보낼 금액',
    ...(transfers.length ? transfers.map(transfer => `${name(transfer.from)} → ${name(transfer.to)} ${won(transfer.amount)}`) : ['보낼 돈 없음']),
  ].join('\n');
}

module.exports = { describeExpense, settlementSummary };
