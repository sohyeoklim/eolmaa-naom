function activeParticipantIds(event) {
  return require('./rounds').expenseMemberIds(event);
}

function selfParticipant(user) {
  return user?.id ? { id: `self:${user.id}`, name: user.nickname?.trim() || '나', userId: user.id } : null;
}

function eventPeople(form, friends, user) {
  const self = selfParticipant(user);
  const friendById = new Map(friends.map(person => [person.id, person]));
  const candidates = [
    ...(self ? [self] : []),
    ...(form.people || []).map(id => friendById.get(id)).filter(Boolean),
    ...(form.customPeople || []).filter(person => person.name.trim()).map(person => ({ id: person.id, name: person.name.trim() })),
  ];
  const byId = new Map();
  candidates.forEach(person => { if (!byId.has(person.id)) byId.set(person.id, person); });
  const order = [...new Set([...(self ? [self.id] : []), ...(form.memberOrder || []), ...byId.keys()])];
  return order.filter(id => byId.has(id)).map(id => byId.get(id));
}

function addEventFriends(form, ids) {
  return { ...form, people: [...new Set([...(form.people || []), ...ids])],
    memberOrder: [...new Set([...(form.memberOrder || form.people || []), ...ids])] };
}

function addEventPerson(form, person) {
  const name = person.name.trim();
  if (!name) throw Error('추가할 친구의 이름을 입력해 주세요.');
  if (name.length > 50) throw Error('이름은 50자 이내로 입력해 주세요.');
  if (!person.id || (form.customPeople || []).some(value => value.id === person.id) || (form.people || []).includes(person.id)) throw Error('멤버 정보를 다시 확인해 주세요.');
  return { ...form, customPeople: [...(form.customPeople || []), { id: person.id, name }],
    memberOrder: [...new Set([...(form.memberOrder || form.people || []), person.id])] };
}

function removeEventPerson(form, id, user) {
  if (id === selfParticipant(user)?.id) return form;
  return { ...form, people: (form.people || []).filter(value => value !== id),
    customPeople: (form.customPeople || []).filter(person => person.id !== id),
    memberOrder: (form.memberOrder || []).filter(value => value !== id) };
}

function closeEvent(event, revisionId, at) {
  if (!event || event.closed || event.settlementFinalized || event.readOnly)
    throw Error('모임 상태가 바뀌었어요. 모임을 다시 확인해 주세요.');
  const result = require('../../settlement/utils/settlement').settle(event.people, event.expenses, event.payments);
  const revision = { id: revisionId, at, expenses: event.expenses, payments: event.payments, result };
  return { ...event, closed: true, dirty: false, revisions: [...(event.revisions || []), revision] };
}

module.exports = { activeParticipantIds, eventPeople, selfParticipant, addEventFriends, addEventPerson, removeEventPerson, closeEvent };
