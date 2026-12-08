import React,{useState} from 'react';
import {Text,View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useAuth } from '../../features/user/hooks/AuthProvider';
import { useAccount,useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import { Button, s } from '../../shared/components/workspace-ui';
import EmailVerification from '../../features/user/components/EmailVerification';
import PasswordResetForm from '../../features/user/components/PasswordResetForm';

export default function SecurityScreen() {
  const {pendingSaves,setToast}=useAccount();
  const {session,endSession,refreshUser}=useAuth();
  const [resetting,setResetting]=useState(false);
  useAccountRefreshBlock(resetting);
  return <>{session&&<>
    <EmailVerification disabled={pendingSaves>0}/>
    {resetting?<PasswordResetForm initialEmail={session.user.email} lockedEmail disabled={pendingSaves>0} onCancel={()=>setResetting(false)} onVerified={()=>{refreshUser(session.token).catch(()=>{});}} onComplete={()=>endSession(session.token)}/>
      :<View style={s.card}><Text style={s.section}>비밀번호</Text><Text style={s.muted}>가입한 이메일로 인증한 뒤 새 비밀번호를 설정할 수 있어요.</Text><Button secondary disabled={pendingSaves>0} onPress={()=>setResetting(true)}>비밀번호 재설정</Button></View>}
    <View style={s.card}><Text style={s.section}>친구 요청을 받을 이메일</Text><Text selectable style={s.body}>{session.user.email}</Text><Text style={s.muted}>서로 이메일 인증을 완료한 뒤, 친구가 이 가입 이메일을 입력하면 요청을 받을 수 있어요.</Text><Button secondary disabled={!session.user.email} onPress={async()=>{try{if(!(await Clipboard.setStringAsync(session.user.email)))throw Error();setToast('가입 이메일을 복사했어요.');}catch{setToast('가입 이메일을 복사하지 못했어요.','error');}}}>가입 이메일 복사</Button></View>
  </>}</>;
}

