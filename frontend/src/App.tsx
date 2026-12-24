import React, { useEffect } from 'react';
import { Stack,usePathname,useGlobalSearchParams } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, typography,layout } from './shared/theme/tokens';
import { APP_DISPLAY_NAME } from './shared/theme/branding';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './features/user/hooks/AuthProvider';
import AccountProvider from './features/account/hooks/AccountProvider';
import NotificationProvider from './features/notification/hooks/NotificationProvider';
import { Loading } from './shared/components/feedback';
import ToastProvider from './shared/components/ui/ToastProvider';
import AppVersionNotice from './features/user/components/AppVersionNotice';
import CategoryProvider from './features/expense/hooks/CategoryProvider';
import { Platform,View } from 'react-native';
import ConfirmationProvider from './shared/components/ui/ConfirmationProvider';
const {safeReturnTo,currentReturnTo}=require('./features/user/utils/auth-return');
const {pageTitle}=require('./pages/layouts/page-metadata');

SplashScreen.preventAutoHideAsync().catch(() => {});
export const unstable_settings = { anchor: '(tabs)' };

function RootStack() {
  const { session, restoring } = useAuth();
  const pathname=usePathname(),params=useGlobalSearchParams();
  const returnTo=currentReturnTo(pathname,params);
  const afterLogin=safeReturnTo(params.returnTo)||'/';
  const title=pageTitle(pathname,params);
  useEffect(()=>{if(Platform.OS==='web'&&typeof document!=='undefined'){document.title=`${title} · ${APP_DISPLAY_NAME}`;document.documentElement.lang='ko';}},[title]);
  if (restoring) return <SafeAreaView style={{flex:1,backgroundColor:colors.background}}><Loading label="로그인 상태를 확인하고 있어요"/></SafeAreaView>;
  return <ConfirmationProvider scope={`${session?.token??'signed-out'}:${pathname}`}><View style={{flex:1,width:'100%',maxWidth:session?layout.content:undefined,alignSelf:'center'}}><NotificationProvider key={session?.token ?? 'signed-out'}><AccountProvider>
    <CategoryProvider>
    <AppVersionNotice/>
    <Stack screenOptions={{headerTitleAlign:'center',headerTitleStyle:{fontFamily:typography.semibold},headerTintColor:colors.textPrimary,headerStyle:{backgroundColor:colors.background},headerShadowVisible:false,contentStyle:{backgroundColor:colors.background}}}>
      <Stack.Protected guard={!session} redirectTo={afterLogin}>
        <Stack.Screen name="welcome" options={{title:APP_DISPLAY_NAME,headerShown:false}}/>
        <Stack.Screen name="sign-in" options={{ title: APP_DISPLAY_NAME }}/>
      </Stack.Protected>
      <Stack.Protected guard={!!session} redirectTo={returnTo?{pathname:'/welcome',params:{returnTo}}:'/welcome'}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }}/>
        <Stack.Screen name="group/new" options={{ title: '새 모임' }}/>
        <Stack.Screen name="group/[id]" options={{ title: '모임 상세' }}/>
        <Stack.Screen name="friend/[id]" options={{ title: '친구 상세' }}/>
        <Stack.Screen name="notifications" options={{ title: '알림' }}/>
        <Stack.Screen name="account/[section]" options={{ title: '마이페이지' }}/>
        <Stack.Screen name="feature-guide" options={{ title: '기능 설명' }}/>
        <Stack.Screen name="settle/[id]" options={{ title: '중간정산' }}/>
        <Stack.Screen name="expense/new" options={{ title: '지출 추가', presentation: 'modal' }}/>
        <Stack.Screen name="expense/[id]" options={{ title: '지출 상세' }}/>
        <Stack.Screen name="ledger/new" options={{ title: '가계부 기록' }}/>
        <Stack.Screen name="ledger/day/[date]" options={{ title: '날짜별 내역' }}/>
        <Stack.Screen name="ledger/[id]" options={{ title: '가계부 내역' }}/>
      </Stack.Protected>
      <Stack.Screen name="join/[token]" options={{ title: '지난 모임 합류' }}/>
      <Stack.Screen name="legal/[type]" options={{ title: '서비스 정보' }}/>
      <Stack.Screen name="+not-found" options={{ title: '페이지를 찾을 수 없어요' }}/>
    </Stack>
    </CategoryProvider>
  </AccountProvider></NotificationProvider></View></ConfirmationProvider>;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Pretendard: require('../assets/fonts/Pretendard-Regular.otf'),
    'Pretendard-SemiBold': require('../assets/fonts/Pretendard-SemiBold.otf'),
    'Pretendard-Bold': require('../assets/fonts/Pretendard-Bold.otf'),
    ...Ionicons.font,
  });
  useEffect(() => { SplashScreen.hideAsync().catch(() => {}); }, []);
  return <SafeAreaProvider><ToastProvider><StatusBar style="dark"/>
    {!loaded && !error ? <SafeAreaView style={{flex:1,backgroundColor:colors.background}}><Loading label="서비스를 열고 있어요"/></SafeAreaView>
      : <AuthProvider><View style={{flex:1}}><RootStack/></View></AuthProvider>}
  </ToastProvider></SafeAreaProvider>;
}
