const {hasAlcoholSplit,baseSplitItems}=require('./expense-draft');
const {currencyScale}=require('./currencies');
const {parseForeignAmount,formatForeignAmount,seedForeignShares,foreignDirectItems,foreignDirectTotal,convertToWon,rateParts,allocateRemainders}=require('./travel-expenses');
const fail=(field,message)=>{throw Object.assign(Error(message),{field});};

function alcoholMinorAmount(draft,totalMinor){
 const last=draft.items.at(-1);
 if(Number.isSafeInteger(last.foreignMinorAmount)&&last.foreignMinorAmount>=0&&last.foreignMinorAmount<=totalMinor)return last.foreignMinorAmount;
 const amount=Number(last.amount),total=Number(draft.amount);
 if(!Number.isSafeInteger(amount)||amount<0||!Number.isSafeInteger(total)||total<=0||amount>total)return 0;
 const rounded=Number(allocateRemainders([BigInt(total-amount)*BigInt(totalMinor),BigInt(amount)*BigInt(totalMinor)],BigInt(total),BigInt(totalMinor))[1]);
 return amount>0?Math.max(1,rounded):rounded;
}

function seedForeignAlcoholDraft(draft,currency,totalMinor){
 if(!hasAlcoholSplit(draft)||!Number.isSafeInteger(totalMinor)||totalMinor<=0)return draft;
 const minor=alcoholMinorAmount(draft,totalMinor),last=draft.items.at(-1),base=baseSplitItems(draft);
 // Legacy alcohol inputs were in won, so their old foreignShares may be stale.
 const common=Number.isSafeInteger(last.foreignMinorAmount)?base:base.map(({foreignShares,...item})=>item);
 return {...draft,items:[...(draft.splitMode!=='segments'&&common.every(item=>item.mode==='direct')?seedForeignShares(common,currency,totalMinor-minor):common),
  {...last,foreignAmount:formatForeignAmount(currency,minor,false)}]};
}

function foreignAlcoholTotal(draft,currency){
 const common=foreignDirectTotal(baseSplitItems(draft),currency),alcohol=parseForeignAmount(draft.items.at(-1)?.foreignAmount,currency);
 const total=common+(alcohol??NaN);
 return Number.isSafeInteger(total)?total:NaN;
}

function sameShares(left,right,currency){
 const entries=value=>Object.entries(value||{}).filter(([,amount])=>String(amount).trim()!=='').map(([id,amount])=>[id,parseForeignAmount(amount,currency)]);
 const current=entries(left),original=new Map(entries(right));
 return current.length===original.size&&current.every(([id,amount])=>amount!==null&&original.get(id)===amount);
}
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);

function foreignAlcoholDraft(draft,payment,order,previous){
 const {currency,minorAmount,rate}=payment,won=convertToWon(currency,minorAmount,rate);
 if(!won)fail('amount','외화 결제 금액과 환율을 확인해 주세요.');
 const alcohol=draft.items.at(-1),base=baseSplitItems(draft);
 const minor=parseForeignAmount(alcohol.foreignAmount,currency);
 if(minor===null||minor<=0)fail('alcoholAmount',`술값을 ${currency} 단위의 0보다 큰 금액으로 입력해 주세요.`);
 if(minor>minorAmount)fail('alcoholAmount','술값은 외화 결제 금액 이하여야 해요.');
 const seeded=previous&&hasAlcoholSplit(previous)?seedForeignAlcoholDraft(previous,currency,minorAmount):null;
 const old=previous?.foreignPayment;
 const unchanged=seeded&&old?.currency===currency&&old.minorAmount===minorAmount&&old.rate===rate&&previous.amount===won
  &&seeded.items.length===draft.items.length&&seeded.items.every((item,index)=>{
   const current=draft.items[index];
   return item.id===current.id&&item.mode===current.mode&&same(item.people,current.people)&&same(item.exempt,current.exempt)&&same(item.ratios,current.ratios)
    &&(index===draft.items.length-1?parseForeignAmount(item.foreignAmount,currency)===minor:draft.splitMode==='segments'
      ?Number(item.amount)===Number(current.amount)&&same(item.shares,current.shares)
      :item.mode!=='direct'||sameShares(current.foreignShares,item.foreignShares,currency));
  });
 if(unchanged)return {...draft,foreignPayment:payment,items:draft.items.map((item,index)=>{
  const {foreignAmount,...value}=item;
  return {...value,amount:previous.items[index].amount,shares:previous.items[index].shares,
   ...(index===draft.items.length-1?{foreignMinorAmount:minor}:draft.splitMode!=='segments'&&item.mode==='direct'?{foreignShares:Object.fromEntries(Object.entries(item.foreignShares).filter(([,amount])=>String(amount).trim()!=='').map(([id,amount])=>[id,parseForeignAmount(amount,currency)]))}:{})};
 })};
 const parts=rateParts(rate),divisor=parts.scale*currencyScale(currency);
 const [commonWon,alcoholWon]=allocateRemainders([BigInt(minorAmount-minor)*parts.numerator,BigInt(minor)*parts.numerator],divisor,BigInt(won)).map(Number);
 let common;
 if(draft.splitMode==='segments'){
  common=base;
  const sum=base.reduce((total,item)=>total+(item.mode==='direct'?Object.values(item.shares||{}).reduce((sum,value)=>sum+Number(value),0):Number(item.amount)),0);
  if(sum!==commonWon)fail('split',`기존 구간별 공동 비용 합계를 ${commonWon.toLocaleString('ko-KR')}원에 맞춰 주세요.`);
 }else if(base.every(item=>item.mode==='direct')){
  try{common=foreignDirectItems(base,{...payment,minorAmount:minorAmount-minor},order,undefined,commonWon);}
  catch(error){fail('split',error.message);}
 }else if(base.length===1)common=[{...base[0],amount:commonWon}];
 else fail('split','공동 비용의 분할 방식을 금액·균등·비율 중에서 선택해 주세요.');
 const {foreignAmount,...last}=alcohol;
 return {...draft,amount:String(won),foreignPayment:payment,items:[...common,{...last,amount:alcoholWon,foreignMinorAmount:minor}]};
}

module.exports={seedForeignAlcoholDraft,foreignAlcoholTotal,foreignAlcoholDraft};
