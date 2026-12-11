const { settleEvent, settlementMethod } = require('./settlement');

// A payment must still match a current transfer when confirmation arrives.
function recordTransfer(event, transfer, id, at) {
  if (event.settlementFinalized) return null;
  const { transfers } = settleEvent(event);
  if (!transfers.some(value => value.from === transfer.from && value.to === transfer.to && value.amount === transfer.amount)) return null;
  const payment = { from: transfer.from, to: transfer.to, amount: transfer.amount, id, at, voided: false, kind: event.closed ? 'final' : 'interim' };
  return { ...event, settlementMethod:settlementMethod(event), payments: [...event.payments, payment] };
}

function voidTransfer(event, id, at) {
  if (event.settlementFinalized) return null;
  if (!event.payments.some(payment => payment.id === id && !payment.voided)) return null;
  return { ...event, settlementMethod:settlementMethod(event), payments: event.payments.map(payment => payment.id === id ? { ...payment, voided: true, voidedAt: at } : payment) };
}

function finalizeSettlement(event) {
  if (!event.closed || event.settlementFinalized) throw Error('종료한 모임의 정산 상태를 확인해 주세요.');
  if (settleEvent(event).transfers.length) throw Error('남은 입금을 모두 확인해 주세요.');
  return { ...event, settlementFinalized: true };
}

module.exports = { recordTransfer, voidTransfer, finalizeSettlement };
