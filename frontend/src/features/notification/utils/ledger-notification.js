function ledgerNotificationTarget(kind,eventId) {
  if(!['ledger_goal_threshold','ledger_goal_reminder'].includes(kind)||typeof eventId!=='string'||!/^ledger:\d{4}-(0[1-9]|1[0-2])$/.test(eventId))return null;
  const month=eventId.slice(7);
  return {pathname:'/ledger',params:kind==='ledger_goal_reminder'?{goalMonth:month}:{month}};
}
module.exports={ledgerNotificationTarget};
