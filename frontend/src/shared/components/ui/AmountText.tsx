import React from 'react';
import { Text, StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import { colors, typography } from '../../theme/tokens';

const {formatWonAmount}=require('../../utils/won');
export const formatAmount=(value:number)=>formatWonAmount(Math.abs(value));
export default function AmountText({value,tone,style,large=false,formattedValue}:{value:number;tone?:'positive'|'negative'|'neutral';style?:StyleProp<TextStyle>;large?:boolean;formattedValue?:string}) {
  const zero=value===0&&(!formattedValue||formattedValue==='0원');
  const semantic=zero?'neutral':tone||(value>0?'positive':value<0?'negative':'neutral');
  return <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[s.amount,large&&s.large,{color:semantic==='positive'?colors.positive:semantic==='negative'?colors.negative:colors.textPrimary},style]}>{formattedValue ?? formatAmount(value)}</Text>;
}
const s=StyleSheet.create({amount:{fontFamily:typography.semibold,fontSize:typography.size.body,fontVariant:typography.tabular},large:{fontFamily:typography.bold,fontSize:typography.size.amount,lineHeight:typography.line.amount}});
