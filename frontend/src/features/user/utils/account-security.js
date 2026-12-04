const { validSignupPassword, PASSWORD_HINT, passwordConfirmationError }=require('./signup');
const validEmailAddress=value=>typeof value==='string'&&value.trim().length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const validEmailCode=value=>typeof value==='string'&&/^[0-9]{6}$/.test(value);
function resetPasswordError(password,confirmation) {
  if(!validSignupPassword(password))return PASSWORD_HINT;
  let bytes=0;
  for(const char of password){const point=char.codePointAt(0);bytes+=point<=0x7f?1:point<=0x7ff?2:point<=0xffff?3:4;}
  if(bytes>72)return '비밀번호가 너무 깁니다.';
  return passwordConfirmationError(password,confirmation);
}
module.exports={validEmailAddress,validEmailCode,resetPasswordError};
