const friendDeletionPhrase = name => `${name} 님을 친구 목록에서 삭제하겠습니다`;

function removeSavedFriend(data, id) {
  return {
    ...data,
    friends: data.friends.filter(friend => friend.id !== id),
    groups: data.groups.map(group => ({ ...group, people: group.people.filter(personId => personId !== id) })),
    ...(Array.isArray(data.hiddenFriendIds) ? { hiddenFriendIds: data.hiddenFriendIds.filter(friendId => friendId !== id) } : {}),
  };
}

module.exports = { friendDeletionPhrase, removeSavedFriend };
