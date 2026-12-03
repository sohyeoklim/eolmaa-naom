const emptyMemberFriends = () => ({ friends: [], incoming: [], outgoing: [] });

function selectableFriends(savedFriends, memberFriends) {
  return [...savedFriends, ...memberFriends.map(friend => ({
    id: `member:${friend.id}`,
    name: friend.name,
    friendshipId: friend.id,
  }))];
}

function friendMemberships(events, friend) {
  const { canEditGroup } = require('../../group/utils/shared-groups');
  return events.flatMap(event => {
    // A friendship ID names the other account only in the owner's own records.
    const memberId = canEditGroup(event) ? friend.id : event.sharing?.friendMemberIds?.[friend.id];
    return memberId && event.people.some(person => person.id === memberId)
      ? [{ event, memberId }] : [];
  });
}

function friendBalance(memberships) {
  const { settle, transferAmounts } = require('../../settlement/utils/settlement');
  return memberships.reduce((total, { event, memberId }) => {
    const amounts = transferAmounts(settle(event.people, event.expenses, event.payments).transfers, memberId);
    return { receivable: total.receivable + amounts.receivable, payable: total.payable + amounts.payable };
  }, { receivable: 0, payable: 0 });
}

module.exports = { emptyMemberFriends, selectableFriends, friendMemberships, friendBalance };
