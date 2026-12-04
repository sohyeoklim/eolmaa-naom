import React from 'react';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Image,Pressable,ScrollView,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import {Banner,Loading} from './feedback';
import { s } from './workspace-ui';
import {colors,spacing} from '../theme/tokens';
export function ServicePage({children}){return <SafeAreaView style={s.safe} edges={['bottom','left','right']}><ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={s.container}>{children}</ScrollView></SafeAreaView>;}
export function Result({state,children}){return <><Banner message={state.error} onRetry={state.reload}/>{state.loading?<Loading label="불러오고 있어요…"/>:state.data?children(state.data):!state.error?<Text style={s.muted}>표시할 내용이 없어요.</Text>:null}</>;}
export function Row({title,detail,onPress,route,danger=false,icon}){const router=useRouter();return <Pressable accessibilityRole="button" accessibilityLabel={detail?`${title}, ${detail}`:title} onPress={onPress||(()=>router.push(route))} style={({pressed})=>[s.row,{minHeight:54,opacity:pressed ? 0.6 : 1}]}>{icon&&<Ionicons name={icon} size={22} color={colors.textSecondary}/>}<Text style={[s.body,{flex:1},danger&&{color:colors.negative}]}>{title}</Text>{detail&&<Text style={s.muted}>{detail}</Text>}<Ionicons name="chevron-forward" size={18} color={colors.textSecondary}/></Pressable>;}
export function ProfileAvatar({image,name}){return image?<Image source={{uri:image}} accessibilityLabel="내 프로필 사진" style={{width:64,height:64,borderRadius:32}}/>:<View style={{width:64,height:64,borderRadius:32,alignItems:'center',justifyContent:'center',backgroundColor:colors.primarySoft}}><Text style={s.section}>{(name||'정').slice(0,1)}</Text></View>;}
export function Body({children}){return <Text selectable style={[s.body,{lineHeight:25,marginVertical:spacing.sm}]}>{children}</Text>;}


