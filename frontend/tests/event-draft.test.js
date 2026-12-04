const { test } = require('node:test');
const assert = require('node:assert/strict');
const { eventPeople, activeParticipantIds, selfParticipant, addEventFriends, addEventPerson, removeEventPerson } = require('../src/features/group/utils/event-draft');
const { settle } = require('../src/features/settlement/utils/settlement');
const { selectableFriends } = require('../src/features/friend/utils/member-friends');

test('같은 이름도 다른 ID로 등록하고 비어 있는 이름은 등록하지 않는다', () => {
  const form = { people: ['a'], customPeople: [{ id: 'b', name: ' 민수 ' }, { id: 'c', name: '' }, { id: 'd', name: '영희, 별칭' }] };
  assert.deepEqual(eventPeople(form, [{ id: 'a', name: '민수' }]), [
    { id: 'a', name: '민수' }, { id: 'b', name: '민수' }, { id: 'd', name: '영희, 별칭' },
  ]);
});

const user = { id: 'user-a', nickname: ' 총무 ' };
const friends = [{ id: 'a', name: '민수' }, { id: 'b', name: '영희' }, { id: 'c', name: '지수' }];
const emptyForm = () => ({ name: '저녁 모임', people: [], customPeople: [], memberOrder: [] });

test('친구 그룹에서 고른 회원 친구는 모임마다 같은 연결로 초대하고 이름 친구는 이름으로만 추가한다', () => {
  const available = selectableFriends(friends, [{ id: 'relationship-id', userId: 'private-member-code', name: '민수' }]);
  const form = addEventFriends(emptyForm(), ['a', 'member:relationship-id', 'member:relationship-id']);
  assert.deepEqual(eventPeople(form, available, user), [
    selfParticipant(user),
    friends[0],
    { id: 'member:relationship-id', name: '민수', friendshipId: 'relationship-id' },
  ]);
  assert.deepEqual(eventPeople(form, selectableFriends(friends, []), user), [selfParticipant(user), friends[0]]);
});

test('새 모임에는 로그인한 본인이 첫 멤버로 자동 포함된다', () => {
  assert.deepEqual(eventPeople(emptyForm(), friends, user), [{ id: 'self:user-a', name: '총무', userId: 'user-a' }]);
  assert.equal(selfParticipant({ id: 'user-b', nickname: '다른 총무' }).id, 'self:user-b');
});

test('본인 삭제를 막고 조작된 입력도 실제 계정의 본인 정보를 덮어쓰지 않는다', () => {
  const form = emptyForm();
  assert.equal(removeEventPerson(form, 'self:user-a', user), form);
  const altered = { ...form, people: ['self:user-a'], customPeople: [{ id: 'self:user-a', name: '다른 이름' }], memberOrder: ['self:user-a'] };
  assert.deepEqual(eventPeople(altered, [{ id: 'self:user-a', name: '친구' }], user), [selfParticipant(user)]);
  assert.deepEqual(eventPeople(JSON.parse(JSON.stringify(emptyForm())), friends, user)[0], selfParticipant(user));
});

test('저장한 친구와 직접 입력한 이름은 추가한 순서로 한 목록에 모인다', () => {
  let form = addEventFriends(emptyForm(), ['b']);
  form = addEventPerson(form, { id: 'manual', name: ' 철수 ' });
  form = addEventFriends(form, ['a']);
  assert.deepEqual(eventPeople(form, friends, user).map(person => person.name), ['총무', '영희', '철수', '민수']);
  assert.equal(form.customPeople[0].name, '철수');
  assert.deepEqual(eventPeople(JSON.parse(JSON.stringify(form)), friends, user).map(person => person.id), ['self:user-a', 'b', 'manual', 'a']);
});

test('친구 그룹을 반복 선택해도 중복되지 않고 선택 해제와 다시 추가가 반영된다', () => {
  let form = addEventFriends(emptyForm(), ['b']);
  form = addEventFriends(form, ['a', 'b', 'c']);
  form = addEventFriends(form, ['a', 'b', 'c']);
  assert.deepEqual(eventPeople(form, friends, user).map(person => person.id), ['self:user-a', 'b', 'a', 'c']);
  form = removeEventPerson(form, 'b', user);
  assert.ok(!form.people.includes('b'));
  form = addEventFriends(form, ['b']);
  assert.deepEqual(eventPeople(form, friends, user).map(person => person.id), ['self:user-a', 'a', 'c', 'b']);
});

test('직접 추가한 멤버도 목록에서 삭제하며 이름이 같아도 서로 구분한다', () => {
  let form = addEventFriends(emptyForm(), ['a']);
  form = addEventPerson(form, { id: 'manual', name: '민수' });
  assert.equal(eventPeople(form, friends, user).filter(person => person.name === '민수').length, 2);
  const before = JSON.stringify(form);
  const next = removeEventPerson(form, 'manual', user);
  assert.equal(JSON.stringify(form), before);
  assert.deepEqual(eventPeople(next, friends, user).map(person => person.id), ['self:user-a', 'a']);
  assert.deepEqual(next.customPeople, []);
  assert.ok(!next.memberOrder.includes('manual'));
});

test('빈 이름·너무 긴 이름·중복 ID를 거부하고 없어진 친구는 제외한다', () => {
  for (const name of ['', '  ', '가'.repeat(51)]) assert.throws(() => addEventPerson(emptyForm(), { id: 'manual', name }));
  const selected = addEventFriends(emptyForm(), ['a', 'missing']);
  assert.throws(() => addEventPerson(selected, { id: 'a', name: '겹침' }));
  const named = addEventPerson(selected, { id: 'manual', name: '친구' });
  assert.throws(() => addEventPerson(named, { id: 'manual', name: '겹침' }));
  assert.deepEqual(eventPeople(named, [], user).map(person => person.id), ['self:user-a', 'manual']);
});

test('본인과 친구의 새 모임을 저장하면 두 멤버 모두 실제 정산 대상이 된다', () => {
  const form = addEventFriends(emptyForm(), ['a']);
  const members = JSON.parse(JSON.stringify(eventPeople(form, friends, user)));
  const memberIds = members.map(person => person.id);
  const result = settle(members, [{ payer: memberIds[0], amount: 10001, items: [{ mode: 'equal', amount: 10001, people: memberIds }] }]);
  assert.deepEqual(result.transfers, [{ from: 'a', to: 'self:user-a', amount: 5000 }]);
});

test('지출에서 멤버를 제외해도 다른 지출의 기본 멤버와 이전 부담은 유지한다', () => {
  const event = { people: ['a', 'b', 'c'].map(id => ({ id })), inactive: ['c'] };
  const old = { payer: 'a', amount: 30000, items: [{ amount: 30000, people: ['a', 'b', 'c'] }] };
  assert.deepEqual(activeParticipantIds(event),['a','b','c']);
  const next = { payer: 'a', amount: 20000, items: [{ amount: 20000, people: activeParticipantIds(event).filter(id=>id!=='c') }] };
  const result = settle(event.people, [old, next]);
  assert.equal(result.totals.c.owed, 10000);
  assert.equal(result.totals.b.owed, 20000);
  assert.deepEqual(old.items[0].people, ['a', 'b', 'c']);
});
