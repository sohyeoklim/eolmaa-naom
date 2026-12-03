const {canEditGroup}=require('./shared-groups');

function canDeleteEmptyGroup(event){
  return canEditGroup(event)&&!event.settlementFinalized&&Array.isArray(event.expenses)&&event.expenses.length===0
    &&Array.isArray(event.payments)&&event.payments.length===0
    &&(event.revisions||[]).every(revision=>!(revision.expenses||[]).length&&!(revision.payments||[]).length);
}
function removeEmptyGroup(data,id){
  const event=data.events.find(value=>value.id===id);
  if(!canDeleteEmptyGroup(event))throw Error('지출·입금·정산 이력이 없는 모임만 삭제할 수 있어요.');
  return {...data,events:data.events.filter(value=>value.id!==id)};
}
function removeExpense(event,id){
  if(!canEditGroup(event)||event.closed||event.settlementFinalized)throw Error('진행 중인 모임의 총무만 지출을 삭제할 수 있어요.');
  if(!event.expenses.some(expense=>expense.id===id))throw Error('이미 삭제되었거나 변경된 지출이에요.');
  return {...event,expenses:event.expenses.filter(expense=>expense.id!==id)};
}
module.exports={canDeleteEmptyGroup,removeEmptyGroup,removeExpense};
