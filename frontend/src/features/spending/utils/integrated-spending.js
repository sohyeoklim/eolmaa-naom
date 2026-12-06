const {spendingRecords,filterSpending,spendingTrend}=require('./spending');
const {expenseCategory}=require('../../expense/utils/expense-categories');
const {validDateKey}=require('../../../shared/utils/calendar-dates');

function spendingQueryRange(range) {
  if(!range.start)return {start:'',end:range.end};
  const trend=spendingTrend([],range.end);
  const start=[range.start,range.comparison?.start,...trend.map(row=>`${row.month}-01`)].filter(Boolean).sort()[0];
  return {start:start<'1900-01-01'?'1900-01-01':start,end:range.end};
}

function integratedSpendingRecords(personal,events,userId,custom=[]) {
  const unique=new Map();
  for(const event of events) {
    const key=event.sharing?.id?`shared:${event.sharing.id}`:`owned:${event.id}`;
    if(!unique.has(key))unique.set(key,event);
  }
  const group=spendingRecords([...unique.values()],userId,custom);
  const personalRecords=personal.filter(entry=>entry.kind==='expense').map(entry=>{
    if(!Number.isSafeInteger(entry.amount)||entry.amount<1||!validDateKey(entry.date))throw Error('개인 지출의 날짜와 금액을 확인해 주세요.');
    const category=expenseCategory(entry.category,custom);
    return {source:'personal',key:`personal:${entry.id}`,id:entry.id,expenseId:entry.id,eventId:'',eventName:'개인',
      name:entry.title,date:entry.date,amount:entry.amount,paid:entry.amount,total:entry.amount,
      categoryId:category.id||'uncategorized',categoryLabel:category.label,icon:category.icon};
  });
  return {...group,records:[...personalRecords,...group.records.map(record=>({...record,source:'group',key:`group:${record.key}`}))]
    .sort((a,b)=>b.date.localeCompare(a.date)||a.key.localeCompare(b.key))};
}

function selectedRecords(records,range,filters={}) {
  return filterSpending(records,range,filters).filter(record=>!filters.source||filters.source==='all'||record.source===filters.source);
}

function integratedSpendingSummary(records,range,filters={},groupRecords=[]) {
  const selected=selectedRecords(records,range,filters),categories=new Map(),groups=new Map();
  let amount=0n,paid=0n,personalExpense=0n,groupExpense=0n;
  for(const record of selected) {
    const value=BigInt(record.amount);amount+=value;paid+=BigInt(record.paid);
    if(record.source==='personal')personalExpense+=value;else groupExpense+=value;
    const category=categories.get(record.categoryId)||{id:record.categoryId,label:record.categoryLabel,amount:0n};
    category.amount+=value;categories.set(category.id,category);
    if(record.source==='personal')continue;
    const group=groups.get(record.eventId)||{id:record.eventId,label:record.eventName,amount:0n,total:0n};
    group.amount+=value;groups.set(group.id,group);
  }
  if(filters.source!=='personal')for(const record of filterSpending(groupRecords,range,filters)) {
    const group=groups.get(record.eventId)||{id:record.eventId,label:record.eventName,amount:0n,total:0n};
    group.total+=BigInt(record.total);groups.set(group.id,group);
  }
  const sorted=values=>[...values].sort((a,b)=>a.amount>b.amount?-1:a.amount<b.amount?1:a.id.localeCompare(b.id));
  return {records:selected,amount,paid,personalExpense,groupExpense,count:selected.length,groupCount:groups.size,
    categories:sorted(categories.values()),groups:sorted(groups.values())};
}

function integratedSpendingTrend(records,end,filters={}) {
  return spendingTrend([],end).map(month=>{
    const [year,number]=month.month.split('-').map(Number);
    const last=new Date(Date.UTC(year,number,0)).toISOString().slice(0,10);
    const range={start:`${month.month}-01`,end:last<end?last:end};
    return {...month,amount:integratedSpendingSummary(records,range,filters).amount};
  });
}

function integratedClosedSpendingGroups(records,events) {
  const closed=new Set(events.filter(event=>event.closed).map(event=>event.id)),groups=new Map();
  for(const record of records) {
    if(record.source==='personal'||!closed.has(record.eventId))continue;
    const group=groups.get(record.eventId)||{id:record.eventId,name:record.eventName,amount:0n,records:[]};
    group.amount+=BigInt(record.amount);group.records.push(record);groups.set(group.id,group);
  }
  return [...groups.values()];
}

module.exports={spendingQueryRange,integratedSpendingRecords,integratedSpendingSummary,integratedSpendingTrend,integratedClosedSpendingGroups};
