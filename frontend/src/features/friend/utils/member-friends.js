const emptyMemberFriends = () => ({ friends: [], incoming: [], outgoing: [] });

function friendEmail(value) {
  const email=String(value ?? '').trim().toLowerCase();
  return email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:null;
}

function splitFriends(friends) {
  return { members:friends.filter(friend=>!!friend.friendshipId), saved:friends.filter(friend=>!friend.friendshipId) };
}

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

module.exports = { emptyMemberFriends, selectableFriends, friendMemberships, friendBalance, friendEmail, splitFriends };
