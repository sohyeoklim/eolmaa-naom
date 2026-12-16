const { transferAmounts } = require('./settlement');

// Show each transfer once: in my card when involved, otherwise the sender's card.
function settlementMemberCards(event, result, currentMemberId) {
  const self = event.people.find(person => person.id === currentMemberId);
  const people = self ? [self, ...event.people.filter(person => person.id !== self.id)] : event.people;
  const cards = people.map(person => ({ ...person, ...transferAmounts(result.transfers, person.id), transfers: [], payments: [] }));
  const byId = new Map(cards.map(card => [card.id, card]));
  const cardFor = transfer => byId.get(self && (transfer.from === self.id || transfer.to === self.id) ? self.id : transfer.from);
  for (const transfer of result.transfers) cardFor(transfer)?.transfers.push(transfer);
  for (const payment of [...(event.payments || [])].reverse()) cardFor(payment)?.payments.push(payment);
  return cards;
}

module.exports = { settlementMemberCards };
