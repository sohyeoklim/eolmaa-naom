import {useCallback,useEffect,useLayoutEffect,useRef} from 'react';
import type {FlatList,NativeScrollEvent,NativeSyntheticEvent} from 'react-native';
import {useFocusEffect} from 'expo-router';

/** Keep the current query's position through detail navigation and background refresh. */
export function useSpendingListPosition(queryKey:string,ready:boolean){
 const listRef=useRef<FlatList<any>>(null);
 const offset=useRef(0),key=useRef(queryKey),focused=useRef(false),pending=useRef(true);
 const frame=useRef<number|null>(null),latest=useRef({ready});latest.current={ready};
 const restore=useCallback(()=>{
  if(frame.current!==null||!focused.current||!pending.current||!latest.current.ready)return;
  frame.current=requestAnimationFrame(()=>{
   frame.current=null;
   if(!focused.current||!pending.current||!latest.current.ready||!listRef.current)return;
   listRef.current.scrollToOffset({offset:offset.current,animated:false});
   pending.current=false;
  });
 },[]);
 useLayoutEffect(()=>{
  if(key.current!==queryKey){key.current=queryKey;offset.current=0;pending.current=true;}
 },[queryKey]);
 useFocusEffect(useCallback(()=>{
  focused.current=true;pending.current=true;restore();
  return()=>{
   focused.current=false;pending.current=true;
   if(frame.current!==null){cancelAnimationFrame(frame.current);frame.current=null;}
  };
 },[restore]));
 useEffect(()=>{restore();},[queryKey,ready,restore]);
 const onScroll=useCallback((event:NativeSyntheticEvent<NativeScrollEvent>)=>{
  if(focused.current&&!pending.current)offset.current=Math.max(0,event.nativeEvent.contentOffset.y);
 },[]);
 const onScrollBeginDrag=useCallback((event:NativeSyntheticEvent<NativeScrollEvent>)=>{
  if(!focused.current)return;
  pending.current=false;offset.current=Math.max(0,event.nativeEvent.contentOffset.y);
  if(frame.current!==null){cancelAnimationFrame(frame.current);frame.current=null;}
 },[]);
 return {listRef,onScroll,onScrollBeginDrag,onLayout:restore,onContentSizeChange:restore};
}
