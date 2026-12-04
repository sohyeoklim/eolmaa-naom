import React, { useEffect, useState } from 'react';
import { Tabs, useRouter,usePathname } from 'expo-router';
import CreateGroupSheet from '../../features/group/components/CreateGroupSheet';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import ScreenHeader from '../../shared/components/ui/ScreenHeader';
import { colors, layout, radius, spacing, typography } from '../../shared/theme/tokens';
import { useAccount, useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import { subscribeNotificationOpens } from '../../features/notification/api/device-notifications';

export default function BottomTabs() {
  const insets=useSafeAreaInsets();
  const router=useRouter();
  const pathname=usePathname();
  const {notifications,refreshNotifications}=useAccount();
  const [pressed,setPressed]=useState(false);
  const [keyboardVisible,setKeyboardVisible]=useState(false);
  const [creating,setCreating]=useState(false);
  useAccountRefreshBlock(creating);
  useEffect(()=>{
    const show=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillShow':'keyboardDidShow',()=>setKeyboardVisible(true));
    const hide=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillHide':'keyboardDidHide',()=>setKeyboardVisible(false));
    return()=>{show.remove();hide.remove();};
  },[]);
  useEffect(()=>subscribeNotificationOpens(()=>{refreshNotifications();router.navigate('/notifications');}),[router,refreshNotifications]);
  const bell=<Pressable accessibilityRole="button" accessibilityLabel={`알림, 읽지 않은 알림 ${notifications.unread}개`} onPress={()=>router.push('/notifications')} style={s.bell}>
    <Ionicons name="notifications-outline" size={layout.iconLarge} color={colors.textPrimary}/>
    {notifications.unread>0&&<View style={s.bellCount}><Text style={s.bellNumber}>{notifications.unread>99?'99+':notifications.unread}</Text></View>}
  </Pressable>;
  return <View style={s.root}>
    <Tabs screenOptions={{
      tabBarHideOnKeyboard:true,
      tabBarActiveTintColor:colors.positive,tabBarInactiveTintColor:colors.textSecondary,
      tabBarLabelStyle:{fontFamily:typography.semibold,fontSize:typography.size.caption},
      tabBarStyle:{height:layout.tabBar+insets.bottom,paddingBottom:insets.bottom,paddingTop:spacing.sm,backgroundColor:colors.background,borderTopColor:colors.border,elevation:0},
      header:({options})=><ScreenHeader title={options.title} trailing={bell} safeTop/>,
    }}>
      <Tabs.Screen name="index" options={{title:'모임',tabBarIcon:({color,focused})=><Ionicons name={focused?'people':'people-outline'} size={layout.iconLarge} color={color}/>}}/>
      <Tabs.Screen name="friends" options={{title:'친구',tabBarIcon:({color,focused})=><Ionicons name={focused?'person':'person-outline'} size={layout.iconLarge} color={color}/>}}/>
      <Tabs.Screen name="spending" options={{title:'소비내역',tabBarIcon:({color,focused})=><Ionicons name={focused?'bar-chart':'bar-chart-outline'} size={layout.iconLarge} color={color}/>}}/>
      <Tabs.Screen name="activity" options={{href:null}}/>
      <Tabs.Screen name="account" options={{title:'마이페이지',tabBarIcon:({color,focused})=><Ionicons name={focused?'person-circle':'person-circle-outline'} size={layout.iconLarge} color={color}/>}}/>
    </Tabs>
    {pathname==='/'&&!keyboardVisible&&<Pressable accessibilityRole="button" accessibilityLabel="모임 생성" onPress={()=>setCreating(true)} onPressIn={()=>setPressed(true)} onPressOut={()=>setPressed(false)} style={StyleSheet.flatten([s.fab,{bottom:layout.tabBar+insets.bottom+spacing.lg,backgroundColor:pressed?colors.accentPressed:colors.negative}])}><Ionicons name="add-outline" size={layout.iconLarge} color={colors.onAccent}/><Text style={s.fabLabel}>모임 만들기</Text></Pressable>}
    <CreateGroupSheet visible={creating} onClose={()=>setCreating(false)}/>
  </View>;
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:colors.background},
  bell:{width:layout.touch,height:layout.touch,alignItems:'center',justifyContent:'center'},
  bellCount:{position:'absolute',top:spacing.xs,right:0,minWidth:18,borderRadius:radius.full,paddingHorizontal:spacing.xs,backgroundColor:colors.negative},
  bellNumber:{fontFamily:typography.semibold,fontSize:typography.size.caption,color:colors.onAccent,textAlign:'center'},
  fab:{position:'absolute',right:spacing.xl,minHeight:layout.fab,paddingHorizontal:spacing.xl,borderRadius:radius.full,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:spacing.sm},fabLabel:{fontFamily:typography.semibold,fontSize:typography.size.body,color:colors.onAccent}});
