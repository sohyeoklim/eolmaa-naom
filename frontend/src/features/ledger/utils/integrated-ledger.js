const {ledgerSummary} = require('./ledger');
const {spendingRecords, spendingMemberId} = require('../../spending/utils/spending');
const {settle} = require('../../settlement/utils/settlement');

// One row per original group expense. Settlement snapshots and payments are not consumption.
function integratedLedger(personalEntries, events, userId, month, today,custom=[]) {
  const unique = new Map();
  for (const event of events) {
    const key = event.sharing?.id ? `shared:${event.sharing.id}` : `owned:${event.id}`;
    if (!unique.has(key)) unique.set(key, event);
  }
  const groups = [...unique.values()];
  const source = spendingRecords(groups, userId,custom);
  const inMonth = date => date.slice(0,7) === month && date <= today;
  const personal = personalEntries.filter(entry => inMonth(entry.date));
  const summary = ledgerSummary(personal,custom);
  let groupExpense = 0n, groupPaid = 0n, receivable = 0n, payable = 0n;
  const seen = new Set();
  const groupEntries = [];
  const issues = [...source.issues];
  for (const record of source.records) {
    const key = JSON.stringify([record.eventId,record.expenseId]);
    if (seen.has(key) || !inMonth(record.date)) continue;
    seen.add(key);
    groupExpense += BigInt(record.amount);
    groupPaid += BigInt(record.paid);
    groupEntries.push({source:'group',key:`group:${key}`,id:record.expenseId,eventId:record.eventId,eventName:record.eventName,
      title:record.name || '모임 지출',kind:'expense',amount:record.amount,date:record.date,category:record.categoryId,
      total:record.total,paid:record.paid});
  }
  // Outstanding settlements cover all dates, independently of this month's consumption.
  for (const event of groups) {
    const member = spendingMemberId(event,userId);
    if (!member || event.settlementFinalized) continue;
    try {
      for (const transfer of settle(event.people,event.expenses,event.payments || []).transfers) {
        if (transfer.to === member) receivable += BigInt(transfer.amount);
        if (transfer.from === member) payable += BigInt(transfer.amount);
      }
    } catch (error) {
      issues.push({eventId:event.id,eventName:event.name,reason:error.message});
    }
  }
  const categories = new Map(summary.categories.map(item=>[item.id,{...item}]));
  for (const entry of groupEntries) {
    if (!entry.amount) continue;
    const category = categories.get(entry.category) || {id:entry.category,label:source.records.find(record=>record.eventId===entry.eventId&&record.expenseId===entry.id)?.categoryLabel || '미분류',amount:0n};
    category.amount += BigInt(entry.amount);
    categories.set(category.id,category);
  }
  const entries = [...personal.map(entry=>({...entry,source:'personal',key:`personal:${entry.id}`})),...groupEntries]
    .sort((a,b)=>b.date.localeCompare(a.date)||a.key.localeCompare(b.key));
  const activeGroups = groups.filter(event=>!event.closed&&!event.settlementFinalized);
  return {entries,personalExpense:summary.expense,groupExpense,expense:summary.expense+groupExpense,
    income:summary.income,net:summary.income-summary.expense-groupExpense,groupPaid,
    receivable,payable,activeGroups,missingGroups:source.missingGroups,issues,
    categories:[...categories.values()].sort((a,b)=>a.amount>b.amount?-1:a.amount<b.amount?1:a.id.localeCompare(b.id))};
}

module.exports = {integratedLedger};
