// Match LocalDate.plusYears(14) on the server, including February 29 anniversaries.
function isAtLeastFourteen(value,today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})){
 if(!value)return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const birth=new Date(value+'T00:00:00Z');if(Number.isNaN(+birth)||birth.toISOString().slice(0,10)!==value)return false;
 const year=birth.getUTCFullYear()+14,month=birth.getUTCMonth(),day=Math.min(birth.getUTCDate(),new Date(Date.UTC(year,month+1,0)).getUTCDate());
 return `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`<=today;
}
module.exports={isAtLeastFourteen};
