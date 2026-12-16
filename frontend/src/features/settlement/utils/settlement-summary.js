const { allocations, itemAllocations } = require('./settlement');
const { formatWonDigits } = require('../../../shared/utils/won');
const { foreignMoney } = require('../../expense/utils/travel-expenses');
const {displayDate}=require('../../../shared/utils/display-date');

const won = amount => `${formatWonDigits(amount)}원`;
const expenseItemLabel = (expense, item, index) => (expense.game ? '전액 부담' : item.name) || `항목 ${index + 1}`;

function describeExpense(expense, people) {
  const order = people.map(person => person.id);
  const describe = (shares, foreignShares) => people
    .filter(person => shares[person.id] > 0)
    .map(person => {
      const original = foreignShares?.[person.id];
      const converted = won(shares[person.id]);
      if (!expense.foreignPayment || original == null) return `${person.name} ${converted}`;
      return `${person.name} ${foreignMoney({ currency: expense.foreignPayment.currency, minorAmount: original })} → ${converted}`;
    })
    .join(', ');
  const payer = people.find(person => person.id === expense.payer)?.name;
  const total = describe(allocations(expense, order));
  const items = expense.sponsored ? [] : expense.items;
  const alcoholSplit = expense.splitMode === 'alcohol' || expense.alcoholSplit;
  return {
    payment: `${payer} 결제 ${expense.foreignPayment ? `${foreignMoney(expense.foreignPayment)} → ` : ''}${won(expense.amount)}`,
    split: expense.sponsored ? `${payer} 전액 부담 · 다른 사람에게 청구 없음` : `부담: ${total}`,
    items: items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => items.length > 1 || !!item.name || !!item.foreignShares || item.mode === 'ratio')
      .map(({ item, index }) => {
        const exemptionLabel=alcoholSplit&&index===items.length-1?'술값 제외':'비용 빼주기';
        const shares = describe(itemAllocations(item, order), item.foreignShares);
        const exempt = item.mode === 'direct' ? [] : people.filter(person => item.exempt?.includes(person.id));
        const ratios = item.mode === 'ratio' ? people.filter(person => (item.people || []).includes(person.id)).map(person => `${person.name} ${item.ratios[person.id]}%`).join(', ') : '';
        const details = [ratios && `비율 ${ratios}`, shares, ...exempt.map(person => `${person.name} ${exemptionLabel}`)].filter(Boolean);
        const original=expense.foreignPayment&&Number.isSafeInteger(item.foreignMinorAmount)?`${foreignMoney({currency:expense.foreignPayment.currency,minorAmount:item.foreignMinorAmount})} → `:'';
        return `${expenseItemLabel(expense, item, index)} ${original}${won(item.amount)}${details.length ? ` · ${details.join(', ')}` : ''}`;
      }),
  };
}

function settlementSummary(event, transfers) {
  const name = id => event.people.find(person => person.id === id)?.name;
  const expenses = [...event.expenses].sort((a, b) => a.date.localeCompare(b.date));
  return [
    `[${event.name} ${event.closed === false ? '중간정산' : '정산'}]`,
    event.settlementFinalized ? '정산 완료 내역' : event.closed === false ? '현재까지 입력된 지출 기준이며, 추가 지출에 따라 금액이 바뀔 수 있어요.' : '정산 요청 내역 · 실제 송금 후 총무가 입금을 확인해요.',
    '',
    '지출 내역',
    ...(expenses.length ? expenses.flatMap(expense => {
      const { payment, split, items } = describeExpense(expense, event.people);
      return [`• ${displayDate(expense.date)} ${expense.name} · ${payment}`, `  ${split}`, ...items.map(item => `  - ${item}`)];
    }) : ['기록된 지출 없음']),
    ...((event.payments || []).some(payment => payment.kind === 'interim') ? [
      '', '중간정산 내역',
      ...event.payments.filter(payment => payment.kind === 'interim').map(payment =>
        `• ${name(payment.from)} → ${name(payment.to)} ${won(payment.amount)} · ${payment.voided ? '확인 취소' : '확인됨'} · ${displayDate(payment.at,{time:true})}`),
    ] : []),
    '',
    '보낼 금액',
    ...(transfers.length ? transfers.map(transfer => `${name(transfer.from)} → ${name(transfer.to)} ${won(transfer.amount)}`) : ['보낼 돈 없음']),
  ].join('\n');
}

module.exports = { describeExpense, expenseItemLabel, settlementSummary };
