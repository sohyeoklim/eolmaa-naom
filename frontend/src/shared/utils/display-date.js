const {validDateKey}=require('./calendar-dates');
function dateParts(value) {
  if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value))return validDateKey(value)?value.split('-').map(Number):null;
  const date=new Date(value);if(!value||Number.isNaN(date.getTime()))return null;
  return [date.getFullYear(),date.getMonth()+1,date.getDate(),date.getHours(),date.getMinutes()];
}
function displayDate(value,{short=false,time=false}={}) {
  const parts=dateParts(value);if(!parts)return '';
  const [year,month,day,hour=0,minute=0]=parts,pad=value=>String(value).padStart(2,'0');
  const date=short?`${month}월 ${day}일`:`${year}.${pad(month)}.${pad(day)}`;
  return time?`${date} ${pad(hour)}:${pad(minute)}`:date;
}
function relativeDate(value,now=Date.now()) {
  const timestamp=new Date(value).getTime();if(!value||!Number.isFinite(timestamp))return '';
  const seconds=Math.max(0,Math.floor((now-timestamp)/1000));
  if(seconds<60)return '방금 전';
  if(seconds<3600)return `${Math.floor(seconds/60)}분 전`;
  if(seconds<86400)return `${Math.floor(seconds/3600)}시간 전`;
  if(seconds<604800)return `${Math.floor(seconds/86400)}일 전`;
  return displayDate(value);
}
module.exports={displayDate,relativeDate};
