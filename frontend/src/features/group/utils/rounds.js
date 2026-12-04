const activeIds = event => event.people.map(person => person.id);
const getRound = (event, id = event.activeRoundId) => (event.rounds || []).find(round => round.id === id);
const currentSegment = round => round?.segments?.at(-1);
function nextRoundName(event) {
  const rounds = event.rounds || [];
  const numbers = rounds.map(round => /^(\d+)차$/.exec(round.name.trim()))
    .filter(Boolean).map(match => Number(match[1])).filter(number => Number.isSafeInteger(number) && number < Number.MAX_SAFE_INTEGER);
  return `${Math.max(rounds.length, ...numbers) + 1}차`;
}
function expenseMemberIds(event, roundId, segmentId) {
  const round = getRound(event, roundId);
  if (!round) return activeIds(event);
  const segment = round.segments.find(value => value.id === segmentId) || currentSegment(round);
  return [...(segment?.memberIds || [])];
}
function editable(event) { if (event.closed) throw Error('종료된 모임은 수정할 수 없어요.'); }
function validMembers(event, memberIds) {
  const ids = new Set(event.people.map(person => person.id));
  if (!memberIds.length) throw Error('함께할 멤버를 한 명 이상 선택해 주세요.');
  if (new Set(memberIds).size !== memberIds.length || memberIds.some(id => !ids.has(id))) throw Error('멤버를 다시 확인해 주세요.');
}
function makeRound(event, options, at) {
  validMembers(event, options.memberIds);
  const name = options.name ?? nextRoundName(event);
  if (!name.trim()) throw Error('차수 이름을 입력해 주세요.');
  if (!options.id || !options.segmentId || getRound(event, options.id)) throw Error('일정 정보를 다시 확인해 주세요.');
  return { id: options.id, name: name.trim(), place: options.place?.trim() || '', memberIds: [...options.memberIds],
    segments: [{ id: options.segmentId, label: '시작부터', memberIds: [...options.memberIds], at, reason: 'start' }], createdAt: at };
}
function enableRounds(event, options, at) {
  editable(event);
  if (event.rounds?.length) throw Error('이미 일정을 나누고 있어요.');
  const round = makeRound(event, options, at);
  // Existing allocations/payments remain untouched, even if today's members differ.
  const historical = event.expenses.flatMap(expense => [expense.payer, ...expense.items.flatMap(item => [...(item.people || []), ...Object.keys(item.shares || {})])]);
  round.memberIds = [...new Set([...round.memberIds, ...historical])];
  return { ...event, rounds: [round], activeRoundId: round.id,
    expenses: event.expenses.map(expense => ({ ...expense, roundId: round.id })) };
}
function addRound(event, options, at) {
  editable(event);
  const previous = getRound(event);
  if (!previous) throw Error('먼저 일정 나누기를 켜 주세요.');
  const round = makeRound(event, options, at);
  return { ...event, rounds: [...event.rounds, round], activeRoundId: round.id };
}
function deleteRound(event, roundId) {
  editable(event);
  if (!getRound(event, roundId)) throw Error('삭제할 차수를 찾을 수 없어요. 모임을 다시 확인해 주세요.');
  if (event.expenses.some(expense => expense.roundId === roundId)) throw Error('지출이 있는 차수는 삭제할 수 없어요. 지출을 다른 차수로 옮기거나 삭제한 뒤 다시 시도해 주세요.');
  const rounds = event.rounds.filter(round => round.id !== roundId);
  if (!rounds.length) {
    const { rounds: previousRounds, activeRoundId, roundTemplate, ...rest } = event;
    return rest;
  }
  return { ...event, rounds, activeRoundId: rounds.some(round => round.id === event.activeRoundId) ? event.activeRoundId : rounds.at(-1).id };
}
function changeMember(event, options, at) {
  editable(event);
  if (options.type !== 'join') throw Error('멤버 제외는 지출의 함께 나눌 멤버에서 선택해 주세요.');
  if (!options.id || (event.memberHistory || []).some(value => value.id === options.id)) throw Error('참여 변경 정보를 다시 확인해 주세요.');
  const round = getRound(event);
  const active = round ? currentSegment(round).memberIds : activeIds(event);
  let people = event.people, memberId = options.memberId;
  if (options.type === 'join') {
    if (!memberId) {
      const name = options.name?.trim();
      if (!name) throw Error('멤버 이름을 입력해 주세요.');
      memberId = options.personId;
      if (!memberId || people.some(person => person.id === memberId)) throw Error('멤버 정보를 다시 확인해 주세요.');
      people = [...people, { id: memberId, name }];
    } else if (!people.some(person => person.id === memberId)) throw Error('멤버를 찾을 수 없어요.');
    if (active.includes(memberId)) throw Error('이미 함께하고 있는 멤버예요.');
  }
  const members = [...active, memberId];
  const name = people.find(person => person.id === memberId).name;
  const segment = { id: options.id, label: `${name} 합류 후`, memberIds: members, at, reason: 'join', memberId };
  const history = { id: options.id, type: 'join', memberId, roundId: round?.id || null, at };
  return { ...event, people,
    memberHistory: [...(event.memberHistory || []), history],
    ...(round ? { rounds: event.rounds.map(value => value.id === round.id ? { ...value, memberIds: [...new Set([...value.memberIds, memberId])], segments: [...value.segments, segment] } : value) } : {}) };
}
function segmentItems(event, roundId, makeId) {
  const round = getRound(event, roundId);
  if (!round) throw Error('나눌 일정을 선택해 주세요.');
  return round.segments.filter(segment => segment.memberIds.length).map(segment => ({ id: makeId(), segmentId: segment.id,
    name: segment.label, mode: 'equal', amount: '', people: [...segment.memberIds], shares: {} }));
}
function validateExpenseRound(event, expense) {
  if (!event.rounds?.length && !expense.roundId) return;
  if (!expense.roundId || !getRound(event, expense.roundId)) throw Error('지출의 일정을 선택해 주세요.');
}
module.exports = { getRound, currentSegment, nextRoundName, expenseMemberIds, enableRounds, addRound, deleteRound, changeMember, segmentItems, validateExpenseRound };
