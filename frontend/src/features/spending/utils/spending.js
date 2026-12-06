const { allocations } = require('../../settlement/utils/settlement');
const { expenseCategory } = require('../../expense/utils/expense-categories');
const { validDateKey } = require('../../../shared/utils/calendar-dates');
const { canEditGroup } = require('../../group/utils/shared-groups');

function linkedSpendingMember(event, userId) {
  if (!userId) return null;
  const people = event.people || [];
  if (event.sharing?.memberId) return people.some(person => person.id === event.sharing.memberId) ? event.sharing.memberId : null;
  const matches = people.filter(person => person.userId === userId || person.id === `self:${userId}`);
  return matches.length === 1 ? matches[0].id : null;
}

function spendingMemberId(event, userId) {
  const linked = linkedSpendingMember(event, userId);
  if (linked) return linked;
  if (!userId || !canEditGroup(event) || event.sharing?.memberId) return null;
  const mapping = event.spendingMember;
  return mapping?.userId === userId && (event.people || []).some(person => person.id === mapping.memberId) ? mapping.memberId : null;
}

function setSpendingMember(event, userId, memberId) {
  if (!userId || !canEditGroup(event)) throw Error('내가 관리하는 모임에서만 내 멤버를 설정할 수 있어요.');
  if (linkedSpendingMember(event, userId) || event.sharing?.memberId) throw Error('이미 내 계정과 연결된 모임이에요.');
  if (!(event.people || []).some(person => person.id === memberId)) throw Error('모임의 멤버를 다시 선택해 주세요.');
  return { ...event, spendingMember: { userId, memberId } };
}

function spendingRecords(events, userId,custom=[]) {
  const records = [], groupRecords = [], missingGroups = [], issues = [];
  for (const event of events) {
    if (!event.expenses?.length) continue;
    const memberId = spendingMemberId(event, userId);
    if (!memberId) { missingGroups.push(event); continue; }
    for (const expense of event.expenses) {
      try {
        if (!validDateKey(expense.date)) throw Error('지출 날짜를 확인해 주세요.');
        const shares = allocations(expense, event.people.map(person => person.id));
        const amount = shares[memberId], paid = expense.payer === memberId ? expense.amount : 0;
        if (!Number.isSafeInteger(amount) || amount < 0) throw Error('내 부담액을 확인해 주세요.');
        const category = expenseCategory(expense.category,custom,expense.categoryLabel);
        const record={ key: JSON.stringify([event.id, expense.id]), eventId: event.id, eventName: event.name,
          expenseId: expense.id, name: expense.name, date: expense.date, amount, paid, total: expense.amount,
          categoryId: category.id || 'uncategorized', categoryLabel: category.label, icon: category.icon,
          editable: canEditGroup(event) && !event.closed };
        groupRecords.push(record);
        if(amount||paid)records.push(record);
      } catch (error) { issues.push({ eventId: event.id, expenseId: expense.id, eventName: event.name, reason: error.message }); }
    }
  }
  records.sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
  return { records, groupRecords, missingGroups, issues };
}

const dayKey = date => date.toISOString().slice(0, 10);
const utcDate = key => new Date(`${key}T00:00:00Z`);
const monthStart = (year, month) => dayKey(new Date(Date.UTC(year, month, 1)));
const monthEnd = (year, month) => dayKey(new Date(Date.UTC(year, month + 1, 0)));

function spendingPeriod(kind, today, custom = {}) {
  if (!validDateKey(today)) throw Error('기준 날짜를 확인해 주세요.');
  const [year, month, day] = today.split('-').map(Number), index = month - 1;
  if (kind === 'all') return { start: '', end: today, label: '전체 기간', comparison: null };
  if (kind === 'lastMonth') return { start: monthStart(year, index - 1), end: monthEnd(year, index - 1), label: '지난달',
    comparison: { start: monthStart(year, index - 2), end: monthEnd(year, index - 2), label: '그 전 달' } };
  if (kind === 'year') return { start: `${year}-01-01`, end: today, label: '올해',
    comparison: { start: `${year - 1}-01-01`, end: `${year - 1}-${String(month).padStart(2, '0')}-${String(Math.min(day, Number(monthEnd(year - 1, index).slice(-2)))).padStart(2, '0')}`, label: '작년 같은 기간' } };
  if (kind === 'custom') {
    if (!validDateKey(custom.start) || !validDateKey(custom.end) || custom.start > custom.end || custom.end > today) throw Error('오늘까지의 기간을 시작일과 종료일 순서로 선택해 주세요.');
    const days = (utcDate(custom.end) - utcDate(custom.start)) / 86400000 + 1;
    return { start: custom.start, end: custom.end, label: '직접 선택', comparison: {
      start: dayKey(new Date(utcDate(custom.start).getTime() - days * 86400000)),
      end: dayKey(new Date(utcDate(custom.start).getTime() - 86400000)), label: '직전 같은 일수' } };
  }
  return { start: monthStart(year, index), end: today, label: '이번 달', comparison: {
    start: monthStart(year, index - 1), end: dayKey(new Date(Date.UTC(year, index - 1, Math.min(day, Number(monthEnd(year, index - 1).slice(-2)))))), label: '지난달 같은 기간' } };
}

function filterSpending(records, range, filters = {}) {
  return records.filter(record => (!range.start || record.date >= range.start) && (!range.end || record.date <= range.end) &&
    (!filters.eventId || record.eventId === filters.eventId) && (!filters.categoryId || record.categoryId === filters.categoryId));
}

function addMoney(left, right) {
  const total = left + right;
  if (!Number.isSafeInteger(total)) throw Error('집계 금액이 너무 커요. 조회 기간이나 모임을 좁혀 주세요.');
  return total;
}

function spendingSummary(records, range, filters = {}, groupRecords) {
  const selected = filterSpending(records, range, filters);
  const categories = new Map(), groups = new Map();
  let amount = 0, paid = 0;
  for (const record of selected) {
    amount = addMoney(amount, record.amount); paid = addMoney(paid, record.paid);
    const category = categories.get(record.categoryId) || { id: record.categoryId, label: record.categoryLabel, icon: record.icon, amount: 0, count: 0 };
    category.amount = addMoney(category.amount, record.amount); category.count++; categories.set(category.id, category);
    const group = groups.get(record.eventId) || { id: record.eventId, label: record.eventName, amount: 0, count: 0 };
    group.amount = addMoney(group.amount, record.amount); group.count++; groups.set(group.id, group);
  }
  if(groupRecords)for(const record of filterSpending(groupRecords,range,filters)) {
    const group=groups.get(record.eventId)||{id:record.eventId,label:record.eventName,amount:0,count:0};
    group.total=addMoney(group.total||0,record.total);
    groups.set(group.id,group);
  }
  const sorted = values => [...values].sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id));
  return { records: selected, amount, paid, count: selected.length, groupCount: groups.size,
    categories: sorted(categories.values()).map(category => ({ ...category, percentage: amount ? category.amount / amount * 100 : 0 })), groups: sorted(groups.values()) };
}

function groupSpendingBreakdowns(groups) {
  const sorted=rows=>rows.sort((a,b)=>a.amount>b.amount?-1:a.amount<b.amount?1:a.id.localeCompare(b.id));
  return {
    personal:sorted(groups.map(group=>({id:group.id,label:group.label,amount:group.amount}))),
    total:sorted(groups.map(group=>({id:group.id,label:group.label,amount:group.total??0}))),
  };
}

function closedSpendingGroups(records, events) {
  const closedIds = new Set(events.filter(event => event.closed === true).map(event => event.id));
  const groups = new Map();
  for (const record of records) {
    if (!closedIds.has(record.eventId)) continue;
    const group = groups.get(record.eventId) || { id: record.eventId, name: record.eventName, amount: 0, records: [] };
    group.records.push(record);
    group.amount = addMoney(group.amount, record.amount);
    groups.set(record.eventId, group);
  }
  return [...groups.values()];
}

function spendingTrend(records, end, filters = {}, count = 6) {
  const [year, month] = end.split('-').map(Number);
  return Array.from({ length: count }, (_, index) => {
    const monthIndex = month - 1 - index;
    const start = monthStart(year, monthIndex), last = monthEnd(year, monthIndex);
    const summary = spendingSummary(records, { start, end: last < end ? last : end }, filters);
    return { month: start.slice(0, 7), label: `${start.slice(0, 4)}.${start.slice(5, 7)}`, amount: summary.amount };
  });
}

module.exports = { linkedSpendingMember, spendingMemberId, setSpendingMember, spendingRecords, spendingPeriod, filterSpending, spendingSummary, closedSpendingGroups, spendingTrend, groupSpendingBreakdowns };
