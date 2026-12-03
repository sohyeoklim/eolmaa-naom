import React,{useCallback,useEffect,useRef,useState} from 'react';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Image,Pressable,ScrollView,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useAuth} from '../../AuthScreen';
import {callAuthApi} from '../../auth-api';
import {Banner,Loading} from '../../UX';
import {s} from '../workspace/shared';
import {colors,spacing} from '../../theme/tokens';
export function ServicePage({children}){return <SafeAreaView style={s.safe} edges={['bottom','left','right']}><ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={s.container}>{children}</ScrollView></SafeAreaView>;}
export function useService(path,publicAccess=false){
 const {session,requestAccount}=useAuth(),api=useRef(requestAccount);api.current=requestAccount;
 const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),epoch=useRef(0),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;epoch.current++;};},[]);
 const reload=useCallback(async()=>{const run=++epoch.current;if(!path)return;setLoading(true);setError('');try{const next=await(publicAccess?callAuthApi(path,null):api.current(path));if(active.current&&epoch.current===run)setData(next);return next;}catch(e){if(active.current&&epoch.current===run)setError(e.message);return null;}finally{if(active.current&&epoch.current===run)setLoading(false);}},[path,publicAccess,session?.token]);
 useFocusEffect(useCallback(()=>{setData(null);reload();return()=>{epoch.current++;};},[reload]));
 return {data,error,loading,reload,setData};
}
export function Result({state,children}){return <><Banner message={state.error} onRetry={state.reload}/>{state.loading?<Loading label="불러오고 있어요…"/>:state.data?children(state.data):!state.error?<Text style={s.muted}>표시할 내용이 없어요.</Text>:null}</>;}
export function Row({title,detail,onPress,route,danger=false,icon}){const router=useRouter();return <Pressable accessibilityRole="button" accessibilityLabel={detail?`${title}, ${detail}`:title} onPress={onPress||(()=>router.push(route))} style={({pressed})=>[s.row,{minHeight:54,opacity:pressed ? 0.6 : 1}]}>{icon&&<Ionicons name={icon} size={22} color={colors.textSecondary}/>}<Text style={[s.body,{flex:1},danger&&{color:colors.negative}]}>{title}</Text>{detail&&<Text style={s.muted}>{detail}</Text>}<Ionicons name="chevron-forward" size={18} color={colors.textSecondary}/></Pressable>;}
export function ProfileAvatar({image,name}){return image?<Image source={{uri:image}} accessibilityLabel="내 프로필 사진" style={{width:64,height:64,borderRadius:32}}/>:<View style={{width:64,height:64,borderRadius:32,alignItems:'center',justifyContent:'center',backgroundColor:colors.primarySoft}}><Text style={s.section}>{(name||'정').slice(0,1)}</Text></View>;}
export function Body({children}){return <Text selectable style={[s.body,{lineHeight:25,marginVertical:spacing.sm}]}>{children}</Text>;}


