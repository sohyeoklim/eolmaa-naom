const {settleEvent,transferAmounts}=require('./settlement');
const {spendingMemberId}=require('../../spending/utils/spending');

function personalEventAmounts(event,userId,otherMemberId) {
  const memberId=spendingMemberId(event,userId);
  if(!memberId)return {valid:false,reason:'unlinked',receivable:0n,payable:0n};
  if(event.settlementFinalized)return {valid:true,memberId,receivable:0n,payable:0n};
  try{
    let {transfers}=settleEvent(event);
    if(otherMemberId!=null)transfers=transfers.filter(value=>value.from===memberId&&value.to===otherMemberId||value.from===otherMemberId&&value.to===memberId);
    const amounts=transferAmounts(transfers,memberId);
    return {valid:true,memberId,receivable:BigInt(amounts.receivable),payable:BigInt(amounts.payable)};
  }catch{return {valid:false,memberId,reason:'invalid',receivable:0n,payable:0n};}
}

function personalSettlementSummary(events,userId) {
  const amounts=new Map(),seen=new Map(),missingGroups=[],issues=[];
  let receivable=0n,payable=0n;
  for(const event of events){
    const key=event.sharing?.id?`shared:${event.sharing.id}`:`owned:${event.id}`;
    if(seen.has(key)){amounts.set(event.id,seen.get(key));continue;}
    const value=personalEventAmounts(event,userId);seen.set(key,value);amounts.set(event.id,value);
    if(value.valid){receivable+=value.receivable;payable+=value.payable;}
    else if(event.expenses?.length||event.payments?.length)(value.reason==='unlinked'?missingGroups:issues).push(event);
  }
  return {receivable,payable,amounts,missingGroups,issues};
}
module.exports={personalEventAmounts,personalSettlementSummary};
