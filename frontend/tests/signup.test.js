const test = require('node:test');
const assert = require('node:assert/strict');
const {validPersonName}=require('../src/features/user/utils/signup');
const {passwordConfirmationError}=require('../src/features/user/utils/signup');

test('비밀번호 확인은 비어 있거나 다른 경우 가입을 막고 원문 그대로 비교한다',()=>{
  assert.ok(passwordConfirmationError('abcd1234',''));
  assert.ok(passwordConfirmationError('abcd1234',undefined));
  assert.ok(passwordConfirmationError('abcd1234','Abcd1234'));
  assert.ok(passwordConfirmationError('abcd1234','abcd1234 '));
  assert.equal(passwordConfirmationError('abcd1234','abcd1234'),'');
  assert.ok(passwordConfirmationError('changed1234','abcd1234'));
});

test('실명은 공백을 제외한 1~50자로 입력한다',()=>{
  for(const value of [null,undefined,'','   ','가'.repeat(51)])assert.equal(validPersonName(value),false);
  for(const value of ['홍길동',' 김민수 ','Alex Kim','a'.repeat(50)])assert.equal(validPersonName(value),true);
});
const { validSignupPassword } = require('../src/features/user/utils/signup');

test('가입 비밀번호는 문자와 숫자를 모두 포함한 8자 이상이어야 한다', () => {
  for (const value of ['', 'abc1234', 'abcdefgh', '12345678', '!!!!1234', '        ']) {
    assert.equal(validSignupPassword(value), false, value);
  }
  for (const value of ['abcd1234', 'ABCD1234', 'abc!1234', '가나다라마바사1']) {
    assert.equal(validSignupPassword(value), true, value);
  }
});
