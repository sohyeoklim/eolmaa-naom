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

function friendBalance(memberships,userId) {
  const {personalEventAmounts}=require('../../settlement/utils/personal-settlement');
  return memberships.reduce((total,{event,memberId})=>{
    const value=personalEventAmounts(event,userId,memberId);
    if(!value.valid){(value.reason==='unlinked'?total.missingGroups:total.issues).push(event);return total;}
    total.receivable+=value.receivable;total.payable+=value.payable;return total;
  },{receivable:0n,payable:0n,missingGroups:[],issues:[]});
}

module.exports = { emptyMemberFriends, selectableFriends, friendMemberships, friendBalance, friendEmail, splitFriends };
