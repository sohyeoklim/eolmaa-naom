const activeIds = event => event.people.map(person => person.id);
const getRound = (event, id = event.activeRoundId) => (event.rounds || []).find(round => round.id === id);
const currentSegment = round => round?.segments?.at(-1);
function editable(event) { if (event.closed) throw Error('종료된 모임은 수정할 수 없어요.'); }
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
function validateExpenseRound(event, expense) {
  if (!event.rounds?.length && !expense.roundId) return;
  if (!expense.roundId || !getRound(event, expense.roundId)) throw Error('지출의 일정을 선택해 주세요.');
}
module.exports = { getRound, changeMember, validateExpenseRound };
