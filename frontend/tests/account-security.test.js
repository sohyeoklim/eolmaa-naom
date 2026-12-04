const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validEmailAddress,validEmailCode,resetPasswordError}=require('../src/features/user/utils/account-security');

test('이메일 인증은 6자리 숫자만 허용하며 앞의 0을 보존한다',()=>{
  assert.equal(validEmailCode('001234'),true);
  for(const code of ['12345','1234567','12a456','１２３４５６',' 123456',null])assert.equal(validEmailCode(code),false);
});
test('복구 이메일의 형식을 검사하되 입력한 주소 양끝 공백은 허용한다',()=>{
  assert.equal(validEmailAddress(' user@example.com '),true);
  for(const value of ['',null,'a@','a b@example.com',`${'a'.repeat(250)}@test.com`])assert.equal(validEmailAddress(value),false);
});
test('새 비밀번호는 가입 규칙과 재확인 및 서버의 UTF-8 길이 제한을 지킨다',()=>{
  assert.equal(resetPasswordError('pass1234','pass1234'),'');
  assert.equal(resetPasswordError('한글비밀번호123','한글비밀번호123'),'');
  for(const value of ['abc1234','abcdefgh','12345678','가'.repeat(24)+'1'])assert.ok(resetPasswordError(value,value));
  assert.ok(resetPasswordError('pass1234',''));
  assert.ok(resetPasswordError('pass1234','pass5678'));
});
