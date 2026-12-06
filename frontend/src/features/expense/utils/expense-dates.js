const {validDateKey,dateInRange}=require('../../../shared/utils/calendar-dates');

function expenseDateBounds(event){
 return event.type==='여행'?{minDate:event.start,maxDate:event.end||event.start}:{};
}

function initialExpenseDate(event,today){
 if(event.type!=='여행')return validDateKey(event.start)?event.start:today;
 const {minDate,maxDate}=expenseDateBounds(event);
 if(today<minDate)return minDate;
 if(today>maxDate)return maxDate;
 return today;
}

function validateExpenseDate(event,expense,existing){
 const invalid=message=>{throw Object.assign(Error(message),{field:'date'});};
 if(!validDateKey(expense.date))invalid('지출 날짜를 확인해 주세요.');
 // Keep historical dates when editing other fields; new or changed dates follow the current schedule.
 if(existing&&existing.date===expense.date)return;
 if(event.type!=='여행'){
  if(expense.date!==event.start)invalid('모임 날짜가 바뀌었어요. 모임을 다시 열고 지출을 입력해 주세요.');
  return;
 }
 const {minDate,maxDate}=expenseDateBounds(event);
 if(!validDateKey(minDate)||!validDateKey(maxDate)||maxDate<minDate)invalid('여행 일정을 확인해 주세요.');
 if(!dateInRange(expense.date,minDate,maxDate))invalid(`지출 날짜는 여행 기간(${minDate} ~ ${maxDate}) 안에서 선택해 주세요.`);
}

module.exports={expenseDateBounds,initialExpenseDate,validateExpenseDate};
