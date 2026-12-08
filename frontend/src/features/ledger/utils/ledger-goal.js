const {wonDigits,formatWonAmount:won}=require('../../../shared/utils/won');

function goalAmount(input) {
  const digits=wonDigits(input);
  return digits&&Number(digits)>0?Number(digits):null;
}
function goalProgress(expense,amount) {
  if(amount===null)return null;
  const total=BigInt(expense),goal=BigInt(amount);
  if(goal<=0n)throw Error('목표 금액을 확인해 주세요.');
  const percent=total*100n/goal;
  const level=total>=goal?100:total*100n>=goal*80n?80:0;
  const remaining=goal-total;
  return {level,percentage:percent.toString(),width:Number(percent>100n?100n:percent),
    message:remaining>0n?`목표 금액이 ${won(remaining)} 남았어요.`:remaining===0n?'소비 목표 금액에 도달했어요.':`목표 금액보다 ${won(-remaining)} 더 사용했어요.`};
}
module.exports={goalAmount,goalProgress};
