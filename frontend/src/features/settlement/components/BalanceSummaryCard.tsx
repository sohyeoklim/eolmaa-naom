import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, layout, radius, spacing, textStyles, typography } from '../../../shared/theme/tokens';
import AmountText from '../../../shared/components/ui/AmountText';
import Button from '../../../shared/components/ui/Button';

const {formatWonAmount:won}=require('../../../shared/utils/won');
type Props={balance?:number|bigint;payable?:number|bigint;receivable?:number|bigint;caption?:string;onSettle?:()=>void;actionLabel?:string;formatValue?:(value:number)=>string;compact?:boolean};
export default function BalanceSummaryCard({balance=0,payable=balance<0?-balance:0,receivable=balance>0?balance:0,caption,onSettle,actionLabel='중간정산',formatValue,compact=false}:Props) {
  const format=(amount:number|bigint)=>formatValue?formatValue(Number(amount)):won(amount);
  return <View style={[s.card,compact&&s.compact]}>
    <View style={s.heading}>
      {caption&&<Text style={[s.caption,s.grow]}>{caption}</Text>}
      {onSettle&&<Button variant="ghost" onPress={onSettle} style={s.compactAction}>{actionLabel}</Button>}
    </View>
    <View style={s.breakdown}>
      <View style={s.column}><Text style={s.label}>받을 돈</Text><AmountText value={0} formattedValue={format(receivable)} tone={receivable>0?'positive':'neutral'} large style={compact?s.compactAmount:s.amount}/></View>
      <View style={s.divider}/>
      <View style={s.column}><Text style={s.label}>보낼 돈</Text><AmountText value={0} formattedValue={format(payable)} tone={payable>0?'negative':'neutral'} large style={compact?s.compactAmount:s.amount}/></View>
    </View>
  </View>;
}
const s=StyleSheet.create({compact:{padding:spacing.lg},heading:{flexDirection:'row',alignItems:'center',gap:spacing.sm},grow:{flex:1,minWidth:0},compactAmount:{fontSize:typography.size.subtitle,lineHeight:typography.line.subtitle,maxWidth:'100%'},compactAction:{minHeight:layout.touch,paddingHorizontal:spacing.md,paddingVertical:spacing.sm,backgroundColor:colors.primarySoft},card:{backgroundColor:colors.surface,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,padding:spacing.lg,gap:spacing.md},caption:{...textStyles.secondary},label:{...textStyles.label},breakdown:{flexDirection:'row',gap:spacing.md},column:{flex:1,minWidth:0,gap:spacing.xs},divider:{width:layout.border,backgroundColor:colors.border},amount:{fontSize:typography.size.title,lineHeight:typography.line.title,maxWidth:'100%'}});
