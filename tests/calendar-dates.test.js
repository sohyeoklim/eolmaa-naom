const test=require('node:test');
const assert=require('node:assert/strict');
const {dateKey,validDateKey,dateInRange,monthInRange,initialCalendarDate,validBirthDate}=require('../src/shared/utils/calendar-dates');

test('달력은 윤년과 실제 날짜를 검증하고 월·일을 두 자리로 저장한다',()=>{
  assert.equal(dateKey(2000,1,29),'2000-02-29');
  assert.equal(validDateKey('2000-02-29'),true);
  for(const date of ['1900-02-29','2001-02-29','2026-04-31','2026-13-01','2026-00-01','2026-12-00','2026-1-1','invalid'])assert.equal(validDateKey(date),false,date);
});
test('생년월일은 미선택을 허용하고 1900년부터 기준일까지만 허용한다',()=>{
  const today='2026-12-02';
  for(const date of [null,'','1900-01-01','2000-02-29',today])assert.equal(validBirthDate(date,today),true);
  for(const date of ['1899-12-31','2026-12-03','2001-02-29','2026-12'])assert.equal(validBirthDate(date,today),false);
});
test('최소·최대 날짜는 해당 일만 제한하고 그 달의 나머지 유효한 날짜는 선택할 수 있다',()=>{
  assert.equal(monthInRange(2026,11,'2026-12-15','2026-12-20'),true);
  assert.equal(monthInRange(2026,10,'2026-12-15','2026-12-20'),false);
  assert.equal(monthInRange(2026,12,'2026-12-15','2026-12-20'),false);
  assert.equal(dateInRange('2026-12-15','2026-12-15','2026-12-20'),true);
  assert.equal(dateInRange('2026-12-20','2026-12-15','2026-12-20'),true);
  assert.equal(dateInRange('2026-12-14','2026-12-15','2026-12-20'),false);
  assert.equal(dateInRange('2026-12-21','2026-12-15','2026-12-20'),false);
});
test('모임 일정의 연말·연초 이동과 최소일 없는 미래 일정 선택은 유지한다',()=>{
  assert.equal(monthInRange(2026,12,undefined,undefined),true);
  assert.equal(monthInRange(2026,-1,undefined,undefined),true);
  assert.equal(dateInRange('2030-01-01',undefined,undefined),true);
  assert.equal(initialCalendarDate('2030-01-01',undefined,undefined,'2026-12-02'),'2030-01-01');
});
test('달력을 열면 저장된 날짜를 우선 표시하고 비어 있거나 범위 밖이면 안전한 기준일로 시작한다',()=>{
  assert.equal(initialCalendarDate('1995-03-26','1900-01-01','2026-12-02','2026-12-02'),'1995-03-26');
  assert.equal(initialCalendarDate('','1900-01-01','2026-12-01','2026-12-02'),'2026-12-01');
  assert.equal(initialCalendarDate('', '2027-01-01',undefined,'2026-12-02'),'2027-01-01');
  assert.equal(initialCalendarDate('invalid',undefined,undefined,'2026-12-02'),'2026-12-02');
});
