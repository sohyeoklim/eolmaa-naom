const PASSWORD_HINT = '문자와 숫자를 모두 포함해 8자 이상 입력해 주세요.';

function validSignupPassword(value) {
  return typeof value === 'string' && value.length >= 8 && /\p{L}/u.test(value) && /[0-9]/.test(value);
}

function validPersonName(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 50;
}

const genderOptions = [
  { value: 'male', label: '남성' },
  { value: 'female', label: '여성' },
];

function passwordConfirmationError(password,confirmation) {
  if(typeof confirmation!=='string'||!confirmation.length)return '비밀번호를 한 번 더 입력해 주세요.';
  return password===confirmation?'':'비밀번호가 일치하지 않아요.';
}

module.exports = { PASSWORD_HINT, validSignupPassword, validPersonName, genderOptions, passwordConfirmationError };
