import React,{useRef,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../hooks/AuthProvider';
import {Banner} from '../../../shared/components/feedback';
import Button from '../../../shared/components/ui/Button';
import {useToast} from '../../../shared/components/ui/ToastProvider';
import EmailCodeFields,{securityStyles as s} from './EmailCodeFields';
import {colors,layout,opacity} from '../../../shared/theme/tokens';
const {validEmailCode}=require('../utils/account-security');

export default function EmailVerification({disabled=false}:{disabled?:boolean}) {
  const {session,requestAccount,confirmEmailVerification}=useAuth();
  const toast=useToast(),lock=useRef(false);
  const [challenge,setChallenge]=useState(''),[code,setCode]=useState(''),[sentAt,setSentAt]=useState(0);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const verified=!!session?.user.emailVerified;
  async function copyEmail() {
    try {
      if(!session?.user.email||!await Clipboard.setStringAsync(session.user.email))throw Error();
      toast('가입 이메일을 복사했어요.');
    } catch {toast('가입 이메일을 복사하지 못했어요.','error');}
  }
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
    <View style={s.header}>
      <Text accessibilityRole="header" style={s.heading}>로그인 계정</Text>
      <Text style={[s.status,verified?s.verified:s.unverified]}>{verified?'이메일 인증 완료':'이메일 인증 필요'}</Text>
    </View>
    <View style={s.emailBox}>
      <View style={s.emailContent}><Text style={s.hint}>가입 이메일</Text><Text selectable style={s.body}>{session?.user.email}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="가입 이메일 복사" accessibilityState={{disabled:!session?.user.email}} disabled={!session?.user.email} onPress={copyEmail} style={({pressed})=>[s.copy,{opacity:pressed?opacity.pressed:1}]}>
        <Ionicons name="copy-outline" size={layout.icon} color={colors.positive}/>
      </Pressable>
    </View>
    {verified?<Text style={s.hint}>친구가 이 이메일을 입력하면 친구 요청을 받을 수 있어요.</Text>:<>
      <Text style={s.hint}>친구 요청을 주고받으려면 이메일 인증을 완료해 주세요. 친구에게는 이 가입 이메일을 알려주면 돼요.</Text>
      <Banner message={error}/>
      {challenge?<EmailCodeFields code={code} onCode={setCode} onConfirm={confirm} onResend={send} sentAt={sentAt} busy={busy} disabled={disabled}/>:<Button variant="ghost" busy={busy} disabled={disabled} onPress={send}>이메일 인증하기</Button>}
    </>}
  </View>;
}
