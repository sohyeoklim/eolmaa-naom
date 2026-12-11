const test=require('node:test'),assert=require('node:assert/strict');
const {component,all,text}=require('./component-harness.cjs');
const button=(tree,label,type='Button')=>all(tree,type).find(value=>text({props:value})===label);
const tick=()=>new Promise(done=>setImmediate(done));

function login(){
 const calls=[],accepted=[],toasts=[];
 const render=component(require.resolve('../src/features/user/components/AuthScreen.js'),{
  'react-native':{Text:'Text',TextInput:'TextInput',TouchableOpacity:'TouchableOpacity',View:'View'},
  'expo-router':{Link:'Link',useFocusEffect(){}},'../../../shared/theme/tokens':{},
  '../../../shared/components/feedback':{InlineError:'InlineError',Loading:'Loading'},
  '../../../shared/components/ui/ToastProvider':{useToast:()=>message=>toasts.push(message)},
  './SignupConsent':'SignupConsent','../../../shared/components/ui/Avatar':'Avatar','../../../shared/components/CalendarField':{CalendarField:'CalendarField'},
  '../../../shared/components/form-ui':{Action:'Action',styles:{}},
  '../api/auth':{loginAccount:async payload=>{calls.push(payload);return {accessToken:'token',user:{id:'user'}};},registerAccount:async()=>assert.fail('Unexpected signup')},
  './PasswordResetForm':'PasswordResetForm','../hooks/AuthProvider':{useAuth:()=>({session:null,restoring:false,acceptSession:async result=>accepted.push(result)})},
  '../../../shared/utils/calendar-dates':require('../src/shared/utils/calendar-dates'),
  '../utils/minimum-age':require('../src/features/user/utils/minimum-age'),'../utils/signup':require('../src/features/user/utils/signup'),
 });
 function field(tree,label){if(tree?.type?.name==='Field'&&tree.props.label===label)return tree.props;return (tree?.props?.children||[]).flat(Infinity).map(child=>field(child,label)).find(Boolean);}
 return {render,field,calls,accepted,toasts};
}

test('로그인 폼에서 비밀번호 찾기를 열고 완료하면 인증 이메일을 채운 로그인 폼으로 돌아간다',async()=>{
 const h=login();let tree=h.render({});
 h.field(tree,'이메일').setValue('old@example.com');h.field(tree,'비밀번호').setValue('old-password');
 tree=h.render({});button(tree,'비밀번호 찾기','Action').onPress();tree=h.render({});
 const reset=all(tree,'PasswordResetForm')[0];assert.equal(reset.initialEmail,'old@example.com');assert.equal(reset.cancelLabel,'로그인으로 돌아가기');
 assert.match(text(tree),/비밀번호 찾기/);assert.equal(h.calls.length,0);
 reset.onComplete('verified@example.com');tree=h.render({});
 assert.equal(all(tree,'PasswordResetForm').length,0);assert.equal(h.field(tree,'이메일').value,'verified@example.com');
 assert.equal(h.field(tree,'비밀번호').value,'');assert.equal(h.field(tree,'비밀번호').error,'');assert.equal(h.accepted.length,0);
 h.field(tree,'비밀번호').setValue('newpass123');tree=h.render({});await button(tree,'로그인','Action').onPress();
 assert.equal(h.calls[0].email,'verified@example.com');assert.equal(h.calls[0].password,'newpass123');assert.equal(h.accepted.length,1);
});

test('비밀번호 찾기 취소는 입력한 이메일을 보존하고 가입 폼·처리 중에는 찾기를 실행하지 않는다',()=>{
 const h=login();let tree=h.render({});h.field(tree,'이메일').setValue('owner@example.com');tree=h.render({});
 button(tree,'비밀번호 찾기','Action').onPress();all(h.render({}),'PasswordResetForm')[0].onCancel();
 tree=h.render({});assert.equal(h.field(tree,'이메일').value,'owner@example.com');
 assert.equal(button(login().render({initialMode:'signup'}),'비밀번호 찾기','Action'),undefined);
 const disabled=login();tree=disabled.render({disabled:true});const link=button(tree,'비밀번호 찾기','Action');assert.equal(link.disabled,true);link.onPress();assert.equal(all(disabled.render({disabled:true}),'PasswordResetForm').length,0);
});

function resetForm(){
 const requests=[],completed=[],toasts=[];let failure=null;
 const render=component(require.resolve('../src/features/user/components/PasswordResetForm.tsx'),{
  'react-native':{Text:'Text',TextInput:'TextInput',View:'View'},
  '../../../shared/api/client':{callAuthApi:async(path,body)=>{requests.push({path,body});if(failure)throw failure;return path.endsWith('/request')?{challengeId:'challenge',message:'가입한 이메일이라면 인증번호를 보내드려요.'}:path.endsWith('/verify')?{resetToken:'proof'}:null;}},
  '../../../shared/components/feedback':{Banner:'Banner'},'../../../shared/components/ui/Button':'Button',
  '../../../shared/components/ui/ToastProvider':{useToast:()=>message=>toasts.push(message)},
  './EmailCodeFields':{__esModule:true,default:'EmailCodeFields',securityStyles:{}},
  '../utils/account-security':require('../src/features/user/utils/account-security'),'../utils/signup':require('../src/features/user/utils/signup'),
 },{Date});
 return {requests,completed,toasts,fail:error=>{failure=error;},render:(props={})=>render({onCancel(){},onComplete:email=>completed.push(email),...props})};
}

test('이메일 인증 성공 전에는 새 비밀번호를 입력할 수 없고 인증 증명과 함께 변경한 뒤 완료한다',async()=>{
 const h=resetForm();let tree=h.render();assert.match(text(tree),/1 \/ 3/);
 all(tree,'TextInput')[0].onChangeText('  Owner@Example.COM  ');tree=h.render();await button(tree,'이메일 인증번호 받기').onPress();
 assert.equal(h.requests[0].body.email,'owner@example.com');tree=h.render();assert.match(text(tree),/2 \/ 3/);
 assert.equal(all(tree,'TextInput').length,0);assert.equal(button(tree,'새 비밀번호 저장'),undefined);
 all(tree,'EmailCodeFields')[0].onCode('123456');tree=h.render();await all(tree,'EmailCodeFields')[0].onConfirm();
 assert.equal(h.requests[1].body.challengeId,'challenge');assert.equal(h.requests[1].body.code,'123456');
 tree=h.render();assert.match(text(tree),/3 \/ 3/);
 const inputs=all(tree,'TextInput');inputs[0].onChangeText('newpass123');inputs[1].onChangeText('newpass123');tree=h.render();
 await button(tree,'새 비밀번호 저장').onPress();assert.equal(h.requests[2].body.resetToken,'proof');
 assert.equal(h.requests[2].body.password,'newpass123');assert.deepEqual(h.completed,['owner@example.com']);
 assert.match(h.toasts.at(-1),/새 비밀번호로 로그인/);
});

test('인증 실패는 재설정 단계로 넘어가지 않고 다른 이메일 입력 시 이전 인증 정보를 지운다',async()=>{
 const h=resetForm();let tree=h.render({initialEmail:'unknown@example.com'});await button(tree,'이메일 인증번호 받기').onPress();
 tree=h.render();assert.match(text(tree),/가입한 이메일이라면/);all(tree,'EmailCodeFields')[0].onCode('123456');
 h.fail(Error('인증번호가 올바르지 않거나 만료됐어요.'));tree=h.render();await all(tree,'EmailCodeFields')[0].onConfirm();
 tree=h.render();assert.equal(button(tree,'새 비밀번호 저장'),undefined);assert.equal(h.completed.length,0);assert.match(all(tree,'Banner')[0].message,/인증번호/);
 button(tree,'다른 이메일 입력').onPress();tree=h.render();assert.match(text(tree),/1 \/ 3/);assert.equal(all(tree,'EmailCodeFields').length,0);
 assert.equal(all(tree,'Banner')[0].message,'');
});

test('새 비밀번호 불일치와 저장 실패는 완료 처리하지 않고 다시 시도할 수 있다',async()=>{
 const h=resetForm();await button(h.render({initialEmail:'owner@example.com'}),'이메일 인증번호 받기').onPress();
 all(h.render(),'EmailCodeFields')[0].onCode('123456');await all(h.render(),'EmailCodeFields')[0].onConfirm();
 let tree=h.render(),inputs=all(tree,'TextInput');inputs[0].onChangeText('newpass123');inputs[1].onChangeText('different123');
 await button(h.render(),'새 비밀번호 저장').onPress();assert.equal(h.requests.length,2);assert.equal(h.completed.length,0);
 inputs=all(h.render(),'TextInput');inputs[1].onChangeText('newpass123');h.fail(Error('연결 오류'));
 await button(h.render(),'새 비밀번호 저장').onPress();assert.equal(h.completed.length,0);assert.equal(all(h.render(),'TextInput')[0].value,'newpass123');
 h.fail(null);await button(h.render(),'새 비밀번호 저장').onPress();assert.deepEqual(h.completed,['owner@example.com']);
});
