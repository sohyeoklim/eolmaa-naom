import React from 'react';
import {Text,View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import AuthScreen,{useAuth} from '../../AuthScreen';
import { useAccount } from '../workspace/AccountProvider';
import { Button,s } from '../workspace/shared';

export default function AccountScreen() {
  const {pendingSaves,setToast}=useAccount();
  const {session}=useAuth();
  return <><AuthScreen disabled={pendingSaves>0}/>{session&&<View style={s.card}><Text style={s.section}>내 회원 코드</Text><Text selectable style={s.body}>{session.user.id}</Text><Text style={s.muted}>친구 요청을 받고 싶다면 이 코드를 상대방에게 전달하세요.</Text><Button secondary onPress={async()=>{try{if(!(await Clipboard.setStringAsync(session.user.id)))throw Error();setToast('회원 코드를 복사했어요.');}catch{setToast('회원 코드를 복사하지 못했어요.','error');}}}>회원 코드 복사</Button></View>}</>;
}
