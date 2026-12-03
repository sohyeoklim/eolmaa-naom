import React,{useRef,useState} from 'react';
import {Text,TextInput,View} from 'react-native';
import {callAuthApi} from '../../../shared/api/client';
import {Banner} from '../../../shared/components/feedback';
import Button from '../../../shared/components/ui/Button';
import {useToast} from '../../../shared/components/ui/ToastProvider';
import EmailCodeFields,{securityStyles as s} from './EmailCodeFields';
const {validEmailAddress,validEmailCode,resetPasswordError}=require('../utils/account-security');
const {PASSWORD_HINT}=require('../utils/signup');

export default function PasswordResetForm({initialEmail='',lockedEmail=false,disabled=false,onCancel,onComplete,onVerified}: {
  initialEmail?:string;lockedEmail?:boolean;disabled?:boolean;onCancel:()=>void;onComplete:()=>void|Promise<void>;onVerified?:()=>void;
}) {
  const toast=useToast();
  const [email,setEmail]=useState(initialEmail),[step,setStep]=useState('email'),[code,setCode]=useState('');
  const [challenge,setChallenge]=useState(''),[sentAt,setSentAt]=useState(0),[proof,setProof]=useState('');
  const [password,setPassword]=useState(''),[confirmation,setConfirmation]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const lock=useRef(false);
  const fail=(message:string)=>{setError(message);toast(message,'error');};
  async function run(action:()=>Promise<void>) {
    if(lock.current||disabled)return;lock.current=true;setBusy(true);setError('');
    try{await action();}catch(failure:any){fail(failure.message||'요청을 처리하지 못했어요. 다시 시도해 주세요.');}
    finally{lock.current=false;setBusy(false);}
  }
  const send=()=>{
    if(!validEmailAddress(email))return fail('가입한 이메일 주소를 입력해 주세요.');
    run(async()=>{
      const result=await callAuthApi('/api/auth/password-reset/request',{email:email.trim()});
      setChallenge(result.challengeId);setSentAt(Date.now());setCode('');setProof('');setStep('code');toast(result.message,'info');
    });
  };
  const verify=()=>{
    if(!validEmailCode(code))return fail('인증번호 6자리를 입력해 주세요.');
    run(async()=>{
      const result=await callAuthApi('/api/auth/password-reset/verify',{challengeId:challenge,code});
      setProof(result.resetToken);setCode('');setStep('password');toast('이메일을 확인했어요. 새 비밀번호를 설정해 주세요.');
      onVerified?.();
    });
  };
  const complete=()=>{
    const issue=resetPasswordError(password,confirmation);if(issue)return fail(issue);
    run(async()=>{
      await callAuthApi('/api/auth/password-reset/complete',{resetToken:proof,password,passwordConfirmation:confirmation});
      setPassword('');setConfirmation('');setProof('');await onComplete();toast('비밀번호를 변경했어요. 새 비밀번호로 로그인해 주세요.');
    });
  };
  return <View style={s.card}>
    <Text style={s.label}>비밀번호 재설정</Text>
    <Text style={s.hint}>새 비밀번호를 설정하려면 이메일 인증이 필요해요. 재설정 후에는 모든 기기에서 로그아웃돼요.</Text>
    <Banner message={error}/>
    {step==='email'?<>
      <View style={s.field}><Text style={s.label}>가입한 이메일</Text><TextInput accessibilityLabel="비밀번호 재설정 이메일" style={s.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} editable={!lockedEmail&&!busy&&!disabled}/></View>
      <Button busy={busy} disabled={disabled} onPress={send}>이메일 인증번호 받기</Button>
    </>:step==='code'?<>
      <Text style={s.body}>{email.trim()}</Text>
      <Text style={s.hint}>가입한 이메일이라면 인증번호를 보내드려요. 이전에 인증하지 않은 계정도 여기에서 인증할 수 있어요.</Text>
      <EmailCodeFields code={code} onCode={setCode} onConfirm={verify} onResend={send} sentAt={sentAt} busy={busy} disabled={disabled}/>
    </>:<>
      <Text style={s.hint}>이메일 인증 완료 · 10분 안에 새 비밀번호를 저장해 주세요.</Text>
      <View style={s.field}><Text style={s.label}>새 비밀번호</Text><TextInput accessibilityLabel="새 비밀번호" style={s.input} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!busy&&!disabled}/></View>
      <View style={s.field}><Text style={s.label}>새 비밀번호 확인</Text><TextInput accessibilityLabel="새 비밀번호 확인" style={s.input} value={confirmation} onChangeText={setConfirmation} secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!busy&&!disabled}/></View>
      <Text style={s.hint}>{PASSWORD_HINT}</Text>
      <Button busy={busy} disabled={disabled} onPress={complete}>새 비밀번호 저장</Button>
      <Button variant="ghost" disabled={busy||disabled} onPress={()=>{setProof('');setPassword('');setConfirmation('');setStep('email');setError('');}}>이메일 다시 인증하기</Button>
    </>}
    <Button variant="ghost" disabled={busy} onPress={onCancel}>취소</Button>
  </View>;
}
