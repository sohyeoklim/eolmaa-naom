import { colors as designColors, spacing as space, radius as radii, typography as type, layout as measures } from '../theme/tokens';
import React, { useState } from 'react';
import { FlatList, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme/tokens';
import AppEmptyState from './ui/EmptyState';
import { colors as c } from '../theme/compat';

export function InlineError({ children }) {
  return children ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.error}>{children}</Text> : null;
}
export function Badge({ children, tone }) { return <Text style={[s.badge,tone&&{fontFamily: type.regular, color:tone==='negative'?colors.negative:colors.positive,backgroundColor:tone==='negative'?colors.negativeSoft:colors.primarySoft}]}>{children}</Text>; }
export function EmptyState({ title, message, action, onAction, complete }) {
  return <AppEmptyState title={title} message={message} action={action} onAction={onAction} complete={complete}/>;
}
/** @param {{message?: string, onRetry?: () => void, success?: boolean, actionLabel?: string}} props */
export function Banner({ message, onRetry, success, actionLabel = '다시 시도' }) {
  if (!message) return null;
  return <View style={[s.banner, success && {backgroundColor:c.mint}]}><Text accessibilityRole={success ? 'text' : 'alert'} accessibilityLiveRegion="polite" style={s.body}>{message}</Text>{onRetry && <TouchableOpacity accessibilityRole="button" style={s.action} onPress={onRetry}><Text style={s.link}>{actionLabel}</Text></TouchableOpacity>}</View>;
}
export function Help({ title, children }) {
  const [open, setOpen] = useState(false);
  return <View><TouchableOpacity accessibilityRole="button" accessibilityState={{expanded:open}} style={[s.action,{alignSelf:'flex-start',maxWidth:'100%'}]} onPress={()=>setOpen(!open)}><Text style={s.link}>ⓘ {title}</Text></TouchableOpacity>{open && <Text style={s.body}>{children}</Text>}</View>;
}
export function Loading({ label, variant = 'cards' }) {
  return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }} style={s.skeleton}>
    {variant === 'line' ? <View style={[s.skeletonBlock,{width:'36%'}]}/>
      : <>
        {variant==='cards'&&<View style={[s.skeletonBlock,{width:'45%',height:24}]}/>}
        {[0,1,2].map(index=><View key={index} style={s.skeletonCard}>
          <View style={[s.skeletonBlock,{width:index===1?'42%':'62%'}]}/>
          <View style={[s.skeletonBlock,{width:index===2?'56%':'85%',height:12}]}/>
          {variant==='form'&&<View style={[s.skeletonBlock,{height:42}]}/>}
        </View>)}
      </>}
  </View>;
}
export function Segments({ options, value, onChange }) {
  return <View style={s.segments} accessibilityRole="radiogroup">{options.map(option=><TouchableOpacity key={option.value} accessibilityRole="radio" disabled={option.disabled} accessibilityState={{checked:value===option.value,disabled:!!option.disabled}} accessibilityLabel={option.disabled?`${option.label} · 준비 중`:option.label} onPress={()=>onChange(option.value)} style={[s.segment,value===option.value&&s.selected]}><Text style={[s.body,value===option.value&&s.link]}>{option.label}{option.disabled?' · 준비 중':''}</Text></TouchableOpacity>)}</View>;
}
export function PersonSelect({ people, value, onChange, compact=false }) {
  const insets=useSafeAreaInsets();
  const [open,setOpen]=useState(false);
  return <View>
    {!compact&&<Text style={s.title}>결제한 멤버</Text>}
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="결제한 멤버 선택" accessibilityState={{expanded:open}} style={[s.select,compact&&{paddingHorizontal:0,paddingVertical:0,minHeight:measures.touch}]} onPress={()=>setOpen(true)}>
      {compact&&<Text style={s.title}>결제한 멤버</Text>}
      <Text style={[s.body,{flex:1,flexShrink:1,textAlign:compact?'right':'left'}]}>{people.find(p=>p.id===value)?.name||'선택해 주세요'}</Text>
      <Text style={s.link}>변경 ▾</Text>
    </TouchableOpacity>
    <Modal visible={open} transparent animationType="slide" onRequestClose={()=>setOpen(false)}><View style={s.overlay}><View style={[s.sheet,{paddingBottom:insets.bottom+spacing.xl}]} accessibilityViewIsModal><Text accessibilityRole="header" style={s.title}>결제한 멤버 선택</Text><FlatList data={people} keyExtractor={person=>person.id} renderItem={({item:person,index})=><TouchableOpacity key={person.id} accessibilityRole="radio" accessibilityState={{checked:person.id===value}} accessibilityLabel={`${person.name}, 멤버 ${index+1}`} style={s.select} onPress={()=>{onChange(person.id);setOpen(false);}}><Text style={s.body}>{person.name}</Text><Text style={s.link}>{person.id===value?'✓':'○'}</Text></TouchableOpacity>}/><TouchableOpacity accessibilityRole="button" onPress={()=>setOpen(false)} style={s.action}><Text style={s.link}>닫기</Text></TouchableOpacity></View></View></Modal>
  </View>;
}
const s=StyleSheet.create({
  skeleton:{width:'100%',maxWidth:measures.content,alignSelf:'center',paddingHorizontal:space.xl,paddingVertical:space.lg,gap:space.md},
  skeletonCard:{borderWidth:1,borderColor:c.line,borderRadius:radii.card,padding:space.lg,gap:space.md,backgroundColor:c.paper},
  skeletonBlock:{height:16,borderRadius:radii.button,backgroundColor:designColors.border},
  error:{fontFamily: type.regular, color:c.error,fontSize:type.size.small,lineHeight:type.line.caption,marginTop:space.xs}, badge:{fontFamily: type.bold, alignSelf:'flex-start',backgroundColor:c.mint,color:c.primaryDark,borderRadius:radii.card,paddingHorizontal:space.sm,paddingVertical:space.xs,fontSize:type.size.caption,fontWeight:'700'},
  title:{fontFamily: type.bold, fontSize:type.size.subtitle,fontWeight:'700',color:c.ink},body:{fontFamily: type.regular, fontSize:type.size.label,lineHeight:type.line.body,color:c.muted},link:{fontFamily: type.bold, fontSize:type.size.label,fontWeight:'700',color:c.primary},action:{minHeight:44,justifyContent:'center'},banner:{padding:space.lg,borderRadius:radii.card,backgroundColor:c.peach,gap:space.xs},segments:{flexDirection:'row',backgroundColor:c.neutral,borderRadius:radii.button,padding:space.xs,gap:space.xs},segment:{flex:1,minHeight:48,justifyContent:'center',alignItems:'center',paddingHorizontal:space.sm,borderRadius:radii.button},selected:{backgroundColor:c.paper,borderWidth:1,borderColor:c.primary},select:{minHeight:52,flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:space.md,borderBottomWidth:1,borderColor:c.line,gap:space.md},overlay:{flex:1,backgroundColor:designColors.overlay,justifyContent:'flex-end'},sheet:{backgroundColor:c.paper,borderTopLeftRadius:radii.card,borderTopRightRadius:radii.card,padding:space.xl,maxHeight:'80%',width:'100%',maxWidth:660,alignSelf:'center',gap:space.md}
});
