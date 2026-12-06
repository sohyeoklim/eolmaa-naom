import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,AppState,Easing,PanResponder,Platform,type LayoutChangeEvent} from 'react-native';
import {useIsFocused} from 'expo-router';

export const HERO_INTERVAL_MS=5000;

export function useHeroCarousel(count:number){
 const [index,setIndex]=useState(0),[playing,setPlaying]=useState(true);
 const [width,setWidth]=useState(0),[moving,setMoving]=useState(false),[cycle,setCycle]=useState(0);
 const [reduceMotion,setReduceMotion]=useState(false);
 const [active,setActive]=useState(AppState.currentState!=='background'&&AppState.currentState!=='inactive');
 const offset=useRef(new Animated.Value(0)).current;
 const selected=useRef(0),slot=useRef(1),dragStart=useRef(0);
 const nextAutoAt=useRef(Date.now()+HERO_INTERVAL_MS);
 const animation=useRef<Animated.CompositeAnimation|null>(null);
 const focused=useIsFocused();
 useEffect(()=>{
  let mounted=true;
  const honorPreference=(enabled:boolean)=>{if(mounted&&enabled)setPlaying(false);};
  const motionPreference=(enabled:boolean)=>{if(mounted){setReduceMotion(enabled);honorPreference(enabled);}};
  AccessibilityInfo.isReduceMotionEnabled().then(motionPreference,()=>{});
  // RN Web returns true here unconditionally; browsers use reduced-motion and the pause control.
  if(Platform.OS!=='web')AccessibilityInfo.isScreenReaderEnabled().then(honorPreference,()=>{});
  const motion=AccessibilityInfo.addEventListener('reduceMotionChanged',motionPreference);
  const reader=Platform.OS!=='web'?AccessibilityInfo.addEventListener('screenReaderChanged',honorPreference):undefined;
  const app=AppState.addEventListener('change',state=>setActive(state==='active'));
  return()=>{mounted=false;motion?.remove();reader?.remove();app?.remove();};
 },[]);
 const moveTo=useCallback((target:number,animate=true)=>{
  if(!width||count<1)return;
  animation.current?.stop();
  const next=Math.max(0,Math.min(count+1,target));
  nextAutoAt.current=Date.now()+HERO_INTERVAL_MS;
  selected.current=(next-1+count)%count;
  slot.current=next;setIndex(selected.current);setMoving(true);
  const finish=()=>{
   // Identical end cards let both auto-play and a swipe wrap without a visible jump.
   slot.current=next===0?count:next===count+1?1:next;
   offset.setValue(-slot.current*width);
   setMoving(false);setCycle(current=>current+1);
  };
  if(!animate||reduceMotion){finish();return;}
  animation.current=Animated.timing(offset,{toValue:-next*width,duration:550,easing:Easing.inOut(Easing.cubic),useNativeDriver:true});
  animation.current.start(({finished})=>{if(finished)finish();});
 },[count,width,offset,reduceMotion]);
 useLayoutEffect(()=>{
  animation.current?.stop();
  slot.current=selected.current+1;
  nextAutoAt.current=Date.now()+HERO_INTERVAL_MS;
  offset.setValue(-slot.current*width);setMoving(false);
 },[width,count,offset]);
 useEffect(()=>()=>{animation.current?.stop();},[]);
 useEffect(()=>{nextAutoAt.current=Date.now()+HERO_INTERVAL_MS;},[active,focused]);
 useEffect(()=>{
  if(!playing||!active||!focused||moving||!width||count<2)return;
  const timer=setTimeout(()=>moveTo(slot.current+1),Math.max(0,nextAutoAt.current-Date.now()));
  return()=>clearTimeout(timer);
 },[playing,active,focused,moving,width,count,cycle,moveTo]);
 const pan=useMemo(()=>PanResponder.create({
  onMoveShouldSetPanResponder:(_event,gesture)=>count>1&&width>0&&Math.abs(gesture.dx)>8&&Math.abs(gesture.dx)>Math.abs(gesture.dy)*1.3,
  onPanResponderGrant:()=>{
   setMoving(true);animation.current?.stop();
   dragStart.current=-slot.current*width;
   offset.stopAnimation(value=>{dragStart.current=value;});
  },
  onPanResponderMove:(_event,gesture)=>offset.setValue(Math.max(-(count+1)*width,Math.min(0,dragStart.current+gesture.dx))),
  onPanResponderRelease:(_event,gesture)=>{
   const start=Math.round(-dragStart.current/width);
   const direction=Math.abs(gesture.dx)>width*.18||Math.abs(gesture.vx)>.35?(gesture.dx>0?-1:1):0;
   moveTo(start+direction);
  },
  onPanResponderTerminate:()=>moveTo(Math.round(-dragStart.current/width)),
  onPanResponderTerminationRequest:()=>false,
 }),[count,width,offset,moveTo]);
 const select=useCallback((value:number)=>{if(count>0)moveTo((value%count+count)%count+1);},[count,moveTo]);
 const onLayout=useCallback((event:LayoutChangeEvent)=>{
  const next=event.nativeEvent.layout.width;
  if(next>0)setWidth(current=>Math.abs(current-next)<.5?current:next);
 },[]);
 return {index,playing,width,offset,panHandlers:pan.panHandlers,onLayout,select,toggle:()=>{nextAutoAt.current=Date.now()+HERO_INTERVAL_MS;setPlaying(current=>!current);}};
}
