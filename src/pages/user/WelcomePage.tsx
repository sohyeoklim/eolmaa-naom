import React from 'react';
import {useRouter} from 'expo-router';
import WelcomeScreen from '../../features/user/components/WelcomeScreen';

export default function Welcome() {
  const router=useRouter();
  return <WelcomeScreen onSignup={()=>router.push({pathname:'/sign-in',params:{mode:'signup'}})} onLogin={()=>router.push({pathname:'/sign-in',params:{mode:'login'}})}/>;
}
