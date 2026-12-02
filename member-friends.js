const emptyMemberFriends = () => ({ friends: [], incoming: [], outgoing: [] });

function selectableFriends(savedFriends, memberFriends) {
  return [...savedFriends, ...memberFriends.map(friend => ({
    id: `member:${friend.id}`,
    name: friend.name,
    friendshipId: friend.id,
  }))];
}

module.exports = { emptyMemberFriends, selectableFriends };
