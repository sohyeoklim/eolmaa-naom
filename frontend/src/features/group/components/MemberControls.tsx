import React from 'react';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';

export function ChoiceList({data,value,onSelect}:any) {
  return <FlatList horizontal data={data} keyExtractor={(item:any)=>item.id} showsHorizontalScrollIndicator={false} contentContainerStyle={s.choices} renderItem={({item})=><Pressable accessibilityRole="radio" accessibilityState={{checked:value===item.id}} onPress={()=>onSelect(item.id)} style={[s.chip,value===item.id&&s.selected]}><Text style={s.label}>{item.name}</Text></Pressable>}/>;
}
export const s=StyleSheet.create({box:{gap:spacing.md},choices:{gap:spacing.sm},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,paddingVertical:spacing.sm},title:{...textStyles.label},label:{...textStyles.body},hint:{...textStyles.secondary},error:{...textStyles.secondary,color:colors.error},chip:{minHeight:layout.touch,padding:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button,justifyContent:'center'},selected:{backgroundColor:colors.primarySoft,borderColor:colors.primary},input:{...textStyles.body,minHeight:layout.control,padding:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button,backgroundColor:colors.surface},card:{gap:spacing.md,padding:spacing.lg,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card}});
