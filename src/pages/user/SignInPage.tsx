import React from 'react';
import { KeyboardAvoidingView, Platform, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AuthScreen from '../../features/user/components/AuthScreen';
import {Stack,useLocalSearchParams,useRouter} from 'expo-router';
import BackButton from '../../shared/components/ui/BackButton';
import BrandTitle from '../../shared/components/ui/BrandTitle';
import { s } from '../../shared/components/workspace-ui';

export default function SignIn() {
  const {mode}=useLocalSearchParams<{mode?:string}>();
  const router=useRouter();
  const initialMode=mode==='signup'?'signup':'login';
  return <SafeAreaView style={s.safe} edges={['bottom', 'left', 'right']}><Stack.Screen options={{headerTitle:()=> <BrandTitle/>,headerTitleAlign:'left',headerLeft:()=> <BackButton onPress={()=>router.canGoBack()?router.back():router.replace('/')}/>}}/><KeyboardAvoidingView style={s.shell} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><FlatList data={[]} renderItem={()=>null} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled" ListHeaderComponent={<AuthScreen key={initialMode} initialMode={initialMode}/>}/></KeyboardAvoidingView></SafeAreaView>;
}
