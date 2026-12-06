const {validDateKey}=require('../../../shared/utils/calendar-dates');

// Entries already contain each group's own share, never its full payment or reimbursements.
function ledgerCalendar(month,entries) {
  if(!validDateKey(`${month}-01`))throw Error('조회할 월을 확인해 주세요.');
  const [year,number]=month.split('-').map(Number);
  const first=new Date(`${month}-01T00:00:00Z`).getUTCDay();
  const length=new Date(Date.UTC(year,number,0)).getUTCDate();
  const days=Array.from({length},(_,index)=>({date:`${month}-${String(index+1).padStart(2,'0')}`,day:index+1,expense:0n,income:0n,count:0}));
  for(const entry of entries) {
    if(!validDateKey(entry.date)||entry.date.slice(0,7)!==month)continue;
    if(!Number.isSafeInteger(entry.amount)||entry.amount<0||!['expense','income'].includes(entry.kind))throw Error('기록의 금액을 확인해 주세요.');
    const day=days[Number(entry.date.slice(8,10))-1];
    day[entry.kind]+=BigInt(entry.amount);day.count++;
  }
  const cells=[...Array(first).fill(null),...days];
  while(cells.length%7)cells.push(null);
  return cells;
}

function compactCalendarAmount(value) {
  const amount=BigInt(value);
  for(const [unit,label] of [[1000000000000n,'조'],[100000000n,'억'],[10000n,'만']]) {
    if(amount>=unit){const fraction=amount%unit*10n/unit;return `${amount/unit}${fraction?`.${fraction}`:''}${label}`;}
  }
  return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g,',');
}
module.exports={ledgerCalendar,compactCalendarAmount};
