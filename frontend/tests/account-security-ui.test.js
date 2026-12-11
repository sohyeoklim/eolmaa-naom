const test=require('node:test'),assert=require('node:assert/strict');
const {component,all,text}=require('./component-harness.cjs');

function verification(verified=false) {
  const toasts=[],requests=[],confirmations=[],copies=[];
  const auth={session:{user:{email:'owner@example.com',emailVerified:verified}},
    requestAccount:async path=>{requests.push(path);return {challengeId:'challenge',message:'발송했어요.'};},
    confirmEmailVerification:async(id,code)=>{confirmations.push({id,code});auth.session.user.emailVerified=true;}};
  const clipboard={setStringAsync:async email=>{copies.push(email);return true;}};
  const render=component(require.resolve('../src/features/user/components/EmailVerification.tsx'),{
    'react-native':{Pressable:'Pressable',Text:'Text',View:'View'},'expo-clipboard':clipboard,'@expo/vector-icons/Ionicons':'Icon',
    '../hooks/AuthProvider':{useAuth:()=>auth},'../../../shared/components/feedback':{Banner:'Banner'},
    '../../../shared/components/ui/Button':'Button','../../../shared/components/ui/ToastProvider':{useToast:()=> (message,tone)=>toasts.push({message,tone})},
    './EmailCodeFields':{__esModule:true,default:'EmailCodeFields',securityStyles:{}},
    '../../../shared/theme/tokens':{colors:{},layout:{},opacity:{}},'../utils/account-security':require('../src/features/user/utils/account-security'),
  },{Date});
  return {render:(props={})=>render(props),auth,toasts,requests,confirmations,copies,clipboard};
}

test('로그인 계정에서 가입 이메일을 복사하고 복사 실패도 안내한다',async()=>{
  const h=verification(true);assert.match(text(h.render()),/이메일 인증 완료/);
  const copy=all(h.render(),'Pressable')[0];assert.equal(copy.accessibilityLabel,'가입 이메일 복사');
  await copy.onPress();assert.deepEqual(h.copies,['owner@example.com']);assert.match(h.toasts.at(-1).message,/복사했어요/);
  h.clipboard.setStringAsync=async()=>false;await all(h.render(),'Pressable')[0].onPress();assert.equal(h.toasts.at(-1).tone,'error');
});

test('재구성한 계정 카드에서도 인증번호 요청·검증 후 인증 완료 상태로 바뀐다',async()=>{
  const h=verification();assert.match(text(h.render()),/이메일 인증 필요/);
  await all(h.render(),'Button')[0].onPress();assert.equal(h.requests[0],'/api/auth/email-verification/request');
  all(h.render(),'EmailCodeFields')[0].onCode('123456');await all(h.render(),'EmailCodeFields')[0].onConfirm();
  assert.equal(h.confirmations[0].id,'challenge');assert.equal(h.confirmations[0].code,'123456');
  assert.match(text(h.render()),/이메일 인증 완료/);assert.equal(all(h.render(),'EmailCodeFields').length,0);
});

test('저장 중에는 인증을 요청하지 않고 비밀번호 재설정의 완료·취소 흐름을 유지한다',async()=>{
  const verificationCard=verification();await all(verificationCard.render({disabled:true}),'Button')[0].onPress();assert.equal(verificationCard.requests.length,0);
  const calls=[],auth={session:{token:'current-token',user:{email:'owner@example.com'}},
    endSession:async token=>calls.push(['end',token]),refreshUser:async token=>calls.push(['refresh',token])};
  const render=component(require.resolve('../src/pages/user/SecurityScreen.js'),{
    'react-native':{Text:'Text',View:'View'},'../../features/user/hooks/AuthProvider':{useAuth:()=>auth},
    '../../features/account/hooks/AccountProvider':{useAccount:()=>({pendingSaves:0}),useAccountRefreshBlock(){}},
    '../../shared/components/ui/Button':'Button','../../features/user/components/EmailVerification':'EmailVerification',
    '../../features/user/components/PasswordResetForm':'PasswordResetForm','../../features/user/components/EmailCodeFields':{securityStyles:{}},
  });
  all(render(),'Button')[0].onPress();const reset=all(render(),'PasswordResetForm')[0];
  assert.equal(reset.initialEmail,'owner@example.com');assert.equal(reset.lockedEmail,true);
  reset.onVerified();await reset.onComplete();assert.deepEqual(calls,[['refresh','current-token'],['end','current-token']]);
  reset.onCancel();assert.equal(all(render(),'PasswordResetForm').length,0);assert.equal(all(render(),'Button').length,1);
});
