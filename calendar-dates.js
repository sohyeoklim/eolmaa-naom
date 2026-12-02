const dateKey=(year,month,day)=>[year,month+1,day].map((value,index)=>String(value).padStart(index===0?4:2,'0')).join('-');
function validDateKey(value) {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(value+'T00:00:00Z');
  return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value;
}
function dateInRange(value,minDate,maxDate) {
  return validDateKey(value)&&(!minDate||value>=minDate)&&(!maxDate||value<=maxDate);
}
function monthInRange(year,month,minDate,maxDate) {
  const first=new Date(year,month,1),last=new Date(year,month+1,0);
  return (!minDate||dateKey(last.getFullYear(),last.getMonth(),last.getDate())>=minDate)&&
    (!maxDate||dateKey(first.getFullYear(),first.getMonth(),1)<=maxDate);
}
function initialCalendarDate(value,minDate,maxDate,today) {
  if(dateInRange(value,minDate,maxDate))return value;
  if(minDate&&today<minDate)return minDate;
  if(maxDate&&today>maxDate)return maxDate;
  return today;
}
const BIRTH_DATE_MIN='1900-01-01';
function validBirthDate(value,today=new Date().toISOString().slice(0,10)) {
  return value==null||value===''||dateInRange(value,BIRTH_DATE_MIN,today);
}
module.exports={dateKey,validDateKey,dateInRange,monthInRange,initialCalendarDate,BIRTH_DATE_MIN,validBirthDate};
