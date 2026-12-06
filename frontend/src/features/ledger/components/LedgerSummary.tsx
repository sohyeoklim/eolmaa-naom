import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {colors, radius, spacing, textStyles, typography} from '../../../shared/theme/tokens';
const {formatWonAmount} = require('../../../shared/utils/won');
import type {IntegratedLedger} from '../types/integrated-ledger';

export default function LedgerSummary({summary,month}:{summary:IntegratedLedger;month:string}) {
  return <View style={s.summary}>
    <Text style={textStyles.label}>{Number(month.slice(5))}월 나의 실질 소비</Text>
    <Text style={s.amount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} accessibilityLabel={`실질 소비 ${formatWonAmount(summary.expense)}`}>{formatWonAmount(summary.expense)}</Text>
    <View style={s.row}><Text style={textStyles.secondary}>개인 지출</Text><Text style={textStyles.label}>{formatWonAmount(summary.personalExpense)}</Text></View>
    <View style={s.row}><Text style={textStyles.secondary}>모임 내 부담금</Text><Text style={textStyles.label}>{formatWonAmount(summary.groupExpense)}</Text></View>
    <View style={s.row}><Text style={textStyles.secondary}>수입</Text><Text style={s.income}>{formatWonAmount(summary.income)}</Text></View>
    <View style={s.row}><Text style={textStyles.secondary}>수입 − 실질 소비</Text><Text style={textStyles.label}>{formatWonAmount(summary.net)}</Text></View>
    <Text style={textStyles.secondary}>개인 지출과 모임의 내 부담금을 합산해요. 정산 송수금은 수입·소비에 포함하지 않아요. 계좌 잔액과는 달라요.</Text>
  </View>;
}
const s = StyleSheet.create({summary:{backgroundColor:colors.primarySoft,borderRadius:radius.card,padding:spacing.xl,gap:spacing.md},amount:{...textStyles.title,fontSize:typography.size.hero,lineHeight:typography.line.hero,fontVariant:typography.tabular},row:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:spacing.sm},income:{...textStyles.label,color:colors.positive}});
