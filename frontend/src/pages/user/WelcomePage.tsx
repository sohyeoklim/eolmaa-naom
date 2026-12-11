import React from 'react';
import {useRouter,useLocalSearchParams} from 'expo-router';
import WelcomeScreen from '../../features/user/components/WelcomeScreen';
const {safeReturnTo}=require('../../features/user/utils/auth-return');

export default function Welcome() {
  const router=useRouter();
  const params=useLocalSearchParams(),returnTo=safeReturnTo(params.returnTo);
  const open=(mode:string)=>router.push({pathname:'/sign-in',params:{mode,...(returnTo?{returnTo}:{})}});
  return <WelcomeScreen onSignup={()=>open('signup')} onLogin={()=>open('login')}/>;
}
