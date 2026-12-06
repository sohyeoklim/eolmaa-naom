export function memberFriendsApi(requestAccount, token) {
  return {
    list: () => requestAccount('/api/member-friends', null, token),
    action: (path, body) => requestAccount(`/api/member-friends${path}`, body, token),
    block: friendId => requestAccount('/api/service/blocks', { friendId }, token),
  };
}
