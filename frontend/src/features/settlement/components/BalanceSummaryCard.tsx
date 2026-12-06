import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, layout, radius, spacing, textStyles, typography } from '../../../shared/theme/tokens';
import AmountText from '../../../shared/components/ui/AmountText';
import Button from '../../../shared/components/ui/Button';

type Props={balance:number;payable?:number;receivable?:number;caption?:string;onSettle?:()=>void;actionLabel?:string;formatValue?:(value:number)=>string;compact?:boolean};
export default function BalanceSummaryCard({balance,payable=Math.max(-balance,0),receivable=Math.max(balance,0),caption,onSettle,actionLabel='중간정산',formatValue,compact=false}:Props) {
  return <View style={[s.card,compact&&s.compact]}>
    {caption&&<Text style={s.caption}>{caption}</Text>}
    <View style={compact&&s.balanceRow}>
      <View style={compact?s.balance:s.fullBalance}>
        <Text style={s.label}>총 잔액{balance<0?' · 줄 돈':balance>0?' · 받을 돈':''}</Text>
        <AmountText value={balance} formattedValue={formatValue?.(balance)} large style={compact&&s.compactAmount}/>
      </View>
      {compact&&onSettle&&<Button variant="ghost" onPress={onSettle} style={s.compactAction}>{actionLabel}</Button>}
    </View>
    <View style={[s.breakdown,compact&&s.compactBreakdown]}>
      <View style={s.column}><Text style={s.caption}>줄 돈</Text><AmountText value={-payable} formattedValue={formatValue?.(-payable)} tone="negative"/></View>
      <View style={s.divider}/>
      <View style={s.column}><Text style={s.caption}>받을 돈</Text><AmountText value={receivable} formattedValue={formatValue?.(receivable)} tone="positive"/></View>
    </View>
    {!compact&&onSettle&&<Button variant="ghost" onPress={onSettle} style={s.action}>{actionLabel}</Button>}
  </View>;
}
const s=StyleSheet.create({fullBalance:{gap:spacing.sm},compact:{padding:spacing.lg},balanceRow:{flexDirection:'row',alignItems:'center',gap:spacing.sm},balance:{flex:1,minWidth:0},compactAmount:{fontSize:typography.size.title,lineHeight:typography.line.title},compactAction:{minHeight:layout.touch,paddingHorizontal:spacing.md,paddingVertical:spacing.sm,backgroundColor:colors.primarySoft},compactBreakdown:{marginTop:spacing.xs,paddingTop:spacing.md,borderTopWidth:layout.border,borderColor:colors.border,gap:spacing.lg},card:{backgroundColor:colors.surface,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,padding:spacing.xl,gap:spacing.sm},caption:{...textStyles.secondary},label:{...textStyles.label},breakdown:{flexDirection:'row',marginTop:spacing.md,gap:spacing.xl},column:{flex:1,gap:spacing.xs},divider:{width:layout.border,backgroundColor:colors.border},action:{borderTopWidth:layout.border,borderColor:colors.border,marginTop:spacing.md},amount:{fontFamily:typography.bold}});
