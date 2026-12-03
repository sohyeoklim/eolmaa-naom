import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Platform,RefreshControl,Text,View} from 'react-native';
import {colors,spacing,textStyles} from '../theme/tokens';
const {attachPullToRefresh,PULL_THRESHOLD}=require('../utils/pull-to-refresh');

export default function useListRefresh({refreshing,onRefresh,enabled=true}:{refreshing:boolean;onRefresh:()=>void|Promise<void>;enabled?:boolean}){
 const listRef=useRef<any>(null),current=useRef({refreshing,onRefresh,enabled});
 current.current={refreshing,onRefresh,enabled};
 const [distance,setDistance]=useState(0);
 useEffect(()=>{
  if(Platform.OS!=='web')return;
  const list=listRef.current;
  const node=list?.getScrollableNode?.()||list?.getScrollResponder?.()?.getScrollableNode?.();
  if(!node?.addEventListener)return;
  return attachPullToRefresh(node,{canRefresh:()=>current.current.enabled&&!current.current.refreshing,onDistance:setDistance,onRefresh:()=>current.current.onRefresh()});
 },[]);
 return {listRef,refreshControl:Platform.OS==='web'?undefined:<RefreshControl refreshing={refreshing} enabled={enabled} onRefresh={()=>{if(enabled)void onRefresh();}} tintColor={colors.positive} colors={[colors.positive]} accessibilityLabel="아래로 당겨 모임 새로고침"/>,
  indicator:Platform.OS==='web'&&(distance>0||refreshing)?<View accessibilityLiveRegion="polite" style={{height:refreshing?56:distance,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:spacing.sm}}>
   {refreshing&&<ActivityIndicator color={colors.positive}/>}<Text style={textStyles.secondary}>{refreshing?'모임을 새로고침하고 있어요…':distance>=PULL_THRESHOLD?'놓으면 새로고침해요':'아래로 당겨 새로고침'}</Text>
  </View>:null};
}
