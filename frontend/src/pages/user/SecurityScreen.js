import React,{useState} from 'react';
import {Text,View} from 'react-native';
import { useAuth } from '../../features/user/hooks/AuthProvider';
import { useAccount,useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import Button from '../../shared/components/ui/Button';
import EmailVerification from '../../features/user/components/EmailVerification';
import PasswordResetForm from '../../features/user/components/PasswordResetForm';
import {securityStyles as s} from '../../features/user/components/EmailCodeFields';

export default function SecurityScreen() {
  const {pendingSaves}=useAccount();
  const {session,endSession,refreshUser}=useAuth();
  const [resetting,setResetting]=useState(false);
  useAccountRefreshBlock(resetting);
  return session?<View style={s.page}>
    <EmailVerification disabled={pendingSaves>0}/>
    {resetting?<PasswordResetForm initialEmail={session.user.email} lockedEmail disabled={pendingSaves>0} onCancel={()=>setResetting(false)} onVerified={()=>{refreshUser(session.token).catch(()=>{});}} onComplete={()=>endSession(session.token)}/>
      :<View style={s.card}>
        <View style={s.summary}><Text accessibilityRole="header" style={s.heading}>비밀번호</Text><Text style={s.hint}>가입 이메일로 본인 확인 후 새 비밀번호를 설정해요.</Text></View>
        <Button variant="ghost" disabled={pendingSaves>0} onPress={()=>setResetting(true)}>비밀번호 재설정</Button>
      </View>}
  </View>:null;
}

