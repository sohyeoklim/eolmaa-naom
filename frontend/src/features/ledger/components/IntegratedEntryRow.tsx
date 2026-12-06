import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type {IntegratedEntry} from '../types/integrated-ledger';
import {colors,layout,spacing,textStyles,typography} from '../../../shared/theme/tokens';
const {formatWonAmount:won} = require('../../../shared/utils/won');

export default function IntegratedEntryRow({entry,onPress}:{entry:IntegratedEntry;onPress:()=>void}) {
  const group=entry.source==='group';
  const label=group?`모임 · ${entry.eventName}`:'개인 가계부';
  return <Pressable accessibilityRole="button" accessibilityLabel={`${entry.title}, ${label}, ${entry.date}, ${entry.kind==='income'?'수입':group?'내 부담금':'지출'} ${won(entry.amount)}${group?`, 전체 결제 ${won(entry.total)}, 내가 결제 ${won(entry.paid)}`:''}`} onPress={onPress} style={({pressed})=>[s.row,pressed&&{backgroundColor:colors.surface}]}>
    <Ionicons name={group?'people-outline':'receipt-outline'} size={layout.icon} color={colors.positive}/>
    <View style={s.grow}><Text numberOfLines={1} style={textStyles.label}>{entry.title}</Text><Text numberOfLines={1} style={s.source}>{entry.date.slice(5).replace('-','/')} · {label}</Text></View>
    <View style={s.value}><Text style={[s.amount,entry.kind==='income'&&{color:colors.positive}]}>{entry.kind==='income'?'+':'−'}{won(entry.amount)}</Text>{group&&<Text style={textStyles.secondary}>내 부담금</Text>}</View>
    <Ionicons name="chevron-forward-outline" size={layout.iconSmall} color={colors.textSecondary}/>
  </Pressable>;
}
const s=StyleSheet.create({source:{...textStyles.secondary},row:{minHeight:layout.touch,flexDirection:'row',alignItems:'center',gap:spacing.sm,paddingVertical:spacing.md,borderBottomWidth:layout.border,borderColor:colors.border},grow:{flex:1,minWidth:0,gap:spacing.xs},value:{maxWidth:'55%',alignItems:'flex-end'},amount:{...textStyles.label,fontVariant:typography.tabular,flexShrink:1}});
