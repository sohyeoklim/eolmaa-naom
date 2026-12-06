const {allocations,itemAllocations,settle,transferAmounts}=require('./settlement');
const {expenseItemLabel}=require('./settlement-summary');
const {formatWonAmount:won}=require('../../../shared/utils/won');
const excluded=(item,personId)=>!['direct','ratio'].includes(item.mode)&&item.exempt?.includes(personId);

// Describe the same allocations and confirmed payments used by settlement, without changing the ledger.
function settlementReceipt(event,personId,result=settle(event.people,event.expenses,event.payments||[])) {
  if(!result.totals[personId])throw Error('정산할 멤버를 확인해 주세요.');
  const ids=event.people.map(person=>person.id),name=id=>event.people.find(person=>person.id===id)?.name||'알 수 없음';
  const owedRows=[],paidRows=[];
  let totalExpense=0n,sent=0n,received=0n;
  for(const expense of event.expenses) {
    totalExpense+=BigInt(expense.amount);
    const share=allocations(expense,ids)[personId];
    const details=expense.sponsored?['결제자가 전액 부담하는 지출이에요.']:(expense.items||[]).flatMap((item,index)=>{
      const amount=itemAllocations(item,ids)[personId]||0;
      const exempt=excluded(item,personId);
      if(!amount&&!exempt)return [];
      const count=(item.people||[]).filter(id=>!item.exempt?.includes(id)).length;
      const method=exempt?'비용 제외':item.mode==='direct'?'직접 입력':item.mode==='ratio'?`${item.ratios[personId]}% 분담`:`${count}명 균등`;
      return [`${expenseItemLabel(expense,item,index)} · ${method} · ${won(amount)}`];
    });
    const row={id:expense.id,name:expense.name,date:expense.date,total:expense.amount,payer:name(expense.payer),amount:share,details};
    if(share||!expense.sponsored&&expense.items?.some(item=>excluded(item,personId)))owedRows.push(row);
    if(expense.payer===personId)paidRows.push({...row,amount:expense.amount});
  }
  for(const payment of event.payments||[]) {
    if(payment.voided)continue;
    if(payment.from===personId)sent+=BigInt(payment.amount);
    if(payment.to===personId)received+=BigInt(payment.amount);
  }
  const owed=BigInt(result.totals[personId].owed),paid=BigInt(result.totals[personId].paid);
  const balance=paid-owed+sent-received;
  if(balance!==BigInt(result.totals[personId].balance))throw Error('정산 내역을 다시 확인해 주세요.');
  const movements=transferAmounts(result.transfers,personId);
  return {owedRows,paidRows,totalExpense,owed,paid,sent,received,balance,...movements,
    transfers:result.transfers.filter(transfer=>transfer.from===personId||transfer.to===personId)};
}

module.exports={settlementReceipt};
