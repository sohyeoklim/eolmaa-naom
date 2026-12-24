import React, { useEffect, useState } from 'react';
import { Tabs, useRouter,usePathname } from 'expo-router';
import CreateGroupSheet from '../../features/group/components/CreateGroupSheet';
import CreateGroupButton from '../../features/group/components/CreateGroupButton';
import MemberFriendRequests from '../../features/friend/components/MemberFriendRequests';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import ScreenHeader from '../../shared/components/ui/ScreenHeader';
import { colors, layout, radius, spacing, typography } from '../../shared/theme/tokens';
import { useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import { useNotifications } from '../../features/notification/hooks/NotificationProvider';
import { subscribeNotificationOpens } from '../../features/notification/api/device-notifications';
const {ledgerNotificationTarget}=require('../../features/notification/utils/ledger-notification');

// In Router 58, href:null redirects away from the route. Hide only the tab button.
const secondaryTabOptions={tabBarButton:()=>null,tabBarItemStyle:{display:'none'}};

export default function BottomTabs() {
  const insets=useSafeAreaInsets();
  const router=useRouter();
  const pathname=usePathname();
  const {notifications,refreshNotifications,markNotificationsRead}=useNotifications();
  const [keyboardVisible,setKeyboardVisible]=useState(false);
  const [creating,setCreating]=useState(false);
  useAccountRefreshBlock(creating);
  useEffect(()=>{
    const show=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillShow':'keyboardDidShow',()=>setKeyboardVisible(true));
    const hide=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillHide':'keyboardDidHide',()=>setKeyboardVisible(false));
    return()=>{show.remove();hide.remove();};
  },[]);
  useEffect(()=>subscribeNotificationOpens(data=>{
    const target=ledgerNotificationTarget(data?.kind,data?.eventId);
    if(target){markNotificationsRead(data.notificationId).catch(()=>{});router.navigate(target);}
    else{refreshNotifications();router.navigate('/notifications');}
  }),[router,refreshNotifications,markNotificationsRead]);
  useEffect(()=>setCreating(false),[pathname]);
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
      header:({options})=><ScreenHeader title={options.title} trailing={bell} safeTop brand/>,
    }}>
      <Tabs.Screen name="groups" options={{title:'모임',tabBarIcon:({color,focused})=><Ionicons name={focused?'people':'people-outline'} size={layout.iconLarge} color={color}/>}}/>
      <Tabs.Screen name="ledger" options={{title:'가계부',tabBarIcon:({color,focused})=><Ionicons name={focused?'book':'book-outline'} size={layout.iconLarge} color={color}/>}}/>
      <Tabs.Screen name="friends" options={{title:'친구',tabBarIcon:({color,focused})=><Ionicons name={focused?'person':'person-outline'} size={layout.iconLarge} color={color}/>,header:()=><ScreenHeader title="친구" trailing={<><MemberFriendRequests compact/>{bell}</>} safeTop brand/>}}/>
      <Tabs.Screen name="spending" options={{title:'소비내역',tabBarIcon:({color,focused})=><Ionicons name={focused?'bar-chart':'bar-chart-outline'} size={layout.iconLarge} color={color}/>}}/>
      <Tabs.Screen name="account" options={{title:'마이페이지',tabBarIcon:({color,focused})=><Ionicons name={focused?'person-circle':'person-circle-outline'} size={layout.iconLarge} color={color}/>}}/>
      <Tabs.Screen name="register" options={{...secondaryTabOptions,title:'지출 등록'}}/>
      <Tabs.Screen name="index" options={{...secondaryTabOptions,title:'모임'}}/>
      <Tabs.Screen name="activity" options={secondaryTabOptions}/>
    </Tabs>
    {pathname==='/groups'&&!keyboardVisible&&<CreateGroupButton expanded={creating} onPress={()=>setCreating(true)} style={[s.fab,{bottom:layout.tabBar+insets.bottom+spacing.lg}]}/>}
    <CreateGroupSheet visible={creating} onClose={()=>setCreating(false)}/>
  </View>;
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:colors.background},
  bell:{width:layout.touch,height:layout.touch,alignItems:'center',justifyContent:'center'},
  bellCount:{position:'absolute',top:spacing.xs,right:0,minWidth:18,borderRadius:radius.full,paddingHorizontal:spacing.xs,backgroundColor:colors.negative},
  bellNumber:{fontFamily:typography.semibold,fontSize:typography.size.caption,color:colors.onAccent,textAlign:'center'},
  fab:{position:'absolute',right:spacing.xl}});
