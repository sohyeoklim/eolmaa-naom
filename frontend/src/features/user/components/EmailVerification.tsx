import React,{useRef,useState} from 'react';
import {Text,View} from 'react-native';
import { useAuth } from '../hooks/AuthProvider';
import {Banner} from '../../../shared/components/feedback';
import Button from '../../../shared/components/ui/Button';
import {useToast} from '../../../shared/components/ui/ToastProvider';
import EmailCodeFields,{securityStyles as s} from './EmailCodeFields';
const {validEmailCode}=require('../utils/account-security');

export default function EmailVerification({disabled=false}:{disabled?:boolean}) {
  const {session,requestAccount,confirmEmailVerification}=useAuth();
  const toast=useToast(),lock=useRef(false);
  const [challenge,setChallenge]=useState(''),[code,setCode]=useState(''),[sentAt,setSentAt]=useState(0);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const fail=(message:string)=>{setError(message);toast(message,'error');};
  async function run(action:()=>Promise<void>) {
    if(lock.current||disabled)return;lock.current=true;setBusy(true);setError('');
    try{await action();}catch(failure:any){fail(failure.message||'이메일 인증을 처리하지 못했어요.');}
    finally{lock.current=false;setBusy(false);}
  }
  const send=()=>run(async()=>{
    const result=await requestAccount('/api/auth/email-verification/request',{});
    setChallenge(result.challengeId);setCode('');setSentAt(Date.now());toast(result.message,'info');
  });
  const confirm=()=>{
    if(!validEmailCode(code))return fail('인증번호 6자리를 입력해 주세요.');
    run(async()=>{await confirmEmailVerification(challenge,code);setCode('');setChallenge('');toast('이메일 인증을 완료했어요.');});
  };
  return <View style={s.card}>
    <Text style={s.label}>이메일 인증 {session?.user.emailVerified?'· 완료':'· 미인증'}</Text>
    <Text style={s.body}>{session?.user.email}</Text>
    {session?.user.emailVerified?<Text style={s.hint}>인증된 이메일이에요. 비밀번호 재설정 시에는 안전을 위해 이메일을 다시 확인해요.</Text>:<>
      <Text style={s.hint}>친구 요청을 보내거나 받으려면 이메일 인증이 필요해요. 비밀번호 재설정에도 이메일 확인을 사용해요.</Text>
      <Banner message={error}/>
      {challenge?<EmailCodeFields code={code} onCode={setCode} onConfirm={confirm} onResend={send} sentAt={sentAt} busy={busy} disabled={disabled}/>:<Button variant="ghost" busy={busy} disabled={disabled} onPress={send}>이메일 인증하기</Button>}
    </>}
  </View>;
}
