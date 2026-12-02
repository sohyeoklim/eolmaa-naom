import React, {useId,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {colors,layout,radius,spacing,textStyles} from '../../theme/tokens';

export default function InfoTip({label,message}:{label:string;message:string}) {
  const [hovered,setHovered]=useState(false),[focused,setFocused]=useState(false),[pinned,setPinned]=useState(false);
  const id=useId(),open=hovered||focused||pinned;
  const hide=()=>{setPinned(false);setFocused(false);};
  return <View style={[s.anchor,open&&s.front]}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={message} accessibilityState={{expanded:open}}
      onHoverIn={()=>setHovered(true)} onHoverOut={()=>{setHovered(false);setPinned(false);}} onFocus={()=>setFocused(true)} onBlur={hide} onPress={()=>{setFocused(false);setPinned(!pinned);}} style={({pressed})=>[s.button,(pressed||open)&&s.selected]}>
      <Ionicons name="alert-circle-outline" size={layout.iconLarge} color={colors.textSecondary}/>
    </Pressable>
    {open&&<View nativeID={id} style={s.tip}><Text accessibilityLiveRegion="polite" style={s.text}>{message}</Text></View>}
  </View>;
}
const s=StyleSheet.create({anchor:{position:'relative'},front:{zIndex:1},button:{width:layout.touch,minHeight:layout.touch,alignItems:'center',justifyContent:'center',borderRadius:radius.full},selected:{backgroundColor:colors.surface},tip:{position:'absolute',top:'100%',right:spacing.none,width:layout.tooltipWidth,backgroundColor:colors.surface,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button,padding:spacing.md},text:{...textStyles.secondary}});
