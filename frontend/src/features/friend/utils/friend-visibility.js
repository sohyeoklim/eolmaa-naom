function partitionFriends(friends, hiddenIds = []) {
  const ids = new Set(Array.isArray(hiddenIds) ? hiddenIds : []);
  return { visible: friends.filter(friend => !ids.has(friend.id)), hidden: friends.filter(friend => ids.has(friend.id)) };
}

function setFriendHidden(data, id, hidden) {
  const ids = new Set(Array.isArray(data.hiddenFriendIds) ? data.hiddenFriendIds : []);
  if (hidden) ids.add(id);
  else ids.delete(id);
  return { ...data, hiddenFriendIds: [...ids] };
}

module.exports = { partitionFriends, setFriendHidden };
