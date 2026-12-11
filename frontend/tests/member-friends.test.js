const test = require('node:test');
const assert = require('node:assert/strict');
const { selectableFriends, friendMemberships, friendBalance, friendEmail, splitFriends } = require('../src/features/friend/utils/member-friends');
const { eventPeople } = require('../src/features/group/utils/event-draft');
const { accountView } = require('../src/features/group/utils/shared-groups');
const { allocations } = require('../src/features/settlement/utils/settlement');

const friendshipId = 'friendship-a-b';
const available = (id, name) => selectableFriends([], [{ id: friendshipId, userId: id, name }]);
const expense = (payer, people) => ({ id: 'meal', amount: 10000, payer,
  items: [{ mode: 'equal', amount: 10000, people: people.map(person => person.id) }] });

test('친구 요청 이메일은 가입과 동일하게 양끝 공백과 대소문자를 정리하고 부분 이름·코드는 거절한다',()=>{
  assert.equal(friendEmail('  Friend@Example.COM  '),'friend@example.com');
  for(const value of [null,'','민수','friend-id','friend@','@example.com','friend @example.com','a@b.com\nother@b.com',`${'a'.repeat(250)}@b.com`])assert.equal(friendEmail(value),null);
});

test('같은 이름의 회원 친구와 직접 등록한 친구를 나누어도 과거 모임과 친구 그룹의 ID를 보존한다',()=>{
  const saved=[{id:'saved-minsu',name:'김민수'}];
  const friends=selectableFriends(saved,[{id:friendshipId,userId:'minsu',name:'김민수'}]);
  const before=JSON.stringify(friends),{members,saved:direct}=splitFriends(friends);
  assert.deepEqual(direct,saved);
  assert.equal(members[0].id,`member:${friendshipId}`);
  const people=[{id:'me',userId:'viewer'},...friends];
  const event={id:'old',people,expenses:[expense('me',people)],payments:[]};
  assert.equal(friendMemberships([event],direct[0])[0].memberId,'saved-minsu');
  assert.equal(friendMemberships([event],members[0])[0].memberId,`member:${friendshipId}`);
  assert.equal(friendBalance(friendMemberships([event],direct[0]),'viewer').receivable,3333n);
  assert.equal(friendBalance(friendMemberships([event],members[0]),'viewer').receivable,3333n);
  assert.equal(JSON.stringify(friends),before);
});

test('친구가 총무인 공유 모임은 본인과 같은 친구 연결 ID 대신 실제 총무로 계산한다', () => {
  const ownerFriends = available('bob', '밥');
  const people = eventPeople({ people: [ownerFriends[0].id] }, ownerFriends, { id: 'alice', nickname: '앨리스' });
  const shared = { id: 'dinner', people, expenses: [expense('self:alice', people)], payments: [],
    sharing: { id: 'group', memberId: `member:${friendshipId}`, ownerMemberId: 'self:alice',
      friendMemberIds: { [`member:${friendshipId}`]: 'self:alice' } } };
  const db = accountView({ friends: [], groups: [], events: [] }, { owned: [], joined: [shared], invitations: [] });
  const friend = available('alice', '앨리스')[0];
  const before = JSON.stringify(db);
  const memberships = friendMemberships(db.events, friend);
  assert.equal(memberships.length, 1);
  assert.equal(memberships[0].memberId, 'self:alice');
  assert.deepEqual(friendBalance(memberships,'bob'), { receivable: 0n, payable: 5000n, missingGroups: [], issues: [] });
  const { event, memberId } = memberships[0];
  assert.equal(event.expenses[0].payer === memberId, true);
  assert.equal(allocations(event.expenses[0], people.map(person => person.id))[memberId], 5000);
  assert.equal(JSON.stringify(db), before);
});

test('내 모임과 제삼자가 만든 공유 모임의 서로 다른 멤버 ID로 잔액을 합산한다', () => {
  const friend = available('alice', '앨리스')[0];
  const ownPeople = [{ id: 'self:bob', userId: 'bob' }, { id: friend.id }];
  const own = { id: 'mine', people: ownPeople, expenses: [expense('self:bob', ownPeople)], payments: [] };
  const sharedPeople = [{ id: 'owner-seat' }, { id: 'alice-seat' }, { id: 'bob-seat' }];
  const shared = { id: 'shared:third', readOnly: true, people: sharedPeople,
    expenses: [expense('alice-seat', sharedPeople)], payments: [],
    sharing: { role: 'member', memberId: 'bob-seat', friendMemberIds: { [friend.id]: 'alice-seat' } } };
  const memberships = friendMemberships([own, shared], friend);
  assert.deepEqual(memberships.map(value => value.memberId), [friend.id, 'alice-seat']);
  assert.deepEqual(friendBalance(memberships,'bob'), { receivable: 5000n, payable: 3333n, missingGroups: [], issues: [] });
});

test('공유 모임의 연결 정보가 없거나 멤버가 없어졌으면 같은 ID와 이름으로 추정하지 않는다', () => {
  const friend = available('alice', '같은 이름')[0];
  const event = { id: 'shared:old', readOnly: true, people: [{ id: friend.id, name: friend.name }],
    expenses: [], payments: [], sharing: { memberId: friend.id } };
  assert.deepEqual(friendMemberships([event], friend), []);
  assert.deepEqual(friendMemberships([{ ...event, sharing: { friendMemberIds: { [friend.id]: 'removed' } } }], friend), []);
});

test('이름으로 저장한 친구는 내 모임의 기존 멤버 ID를 사용한다', () => {
  const friend = { id: 'saved-name', name: '친구' };
  const people = [{ id: 'me', userId: 'viewer' }, friend];
  const event = { id: 'mine', people, expenses: [expense('me', people)], payments: [] };
  assert.deepEqual(friendBalance(friendMemberships([event], friend),'viewer'), { receivable: 5000n, payable: 0n, missingGroups: [], issues: [] });
  assert.deepEqual(friendMemberships([{ ...event, id: 'shared:copy', readOnly: true }], friend), []);
});

test('공유 모임의 입금 확인과 확인 취소도 실제 친구의 잔액에 반영한다', () => {
  const friend = available('alice', '앨리스')[0];
  const people = [{ id: 'alice' }, { id: friend.id }];
  const payment = { from: friend.id, to: 'alice', amount: 5000 };
  const event = { id: 'shared:one', readOnly: true, people, expenses: [expense('alice', people)], payments: [payment],
    sharing: { memberId: friend.id, friendMemberIds: { [friend.id]: 'alice' } } };
  assert.deepEqual(friendBalance(friendMemberships([event], friend),'bob'), { receivable: 0n, payable: 0n, missingGroups: [], issues: [] });
  assert.deepEqual(friendBalance(friendMemberships([{ ...event, payments: [{ ...payment, voided: true }] }], friend),'bob'),
    { receivable: 0n, payable: 5000n, missingGroups: [], issues: [] });
});
