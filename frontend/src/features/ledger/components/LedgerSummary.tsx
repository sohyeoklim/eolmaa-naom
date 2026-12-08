import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {AmountText} from '../../../shared/components/ui';
import {colors,layout,radius,spacing,textStyles,typography} from '../../../shared/theme/tokens';
const {formatWonAmount} = require('../../../shared/utils/won');
import type {IntegratedLedger} from '../types/integrated-ledger';
import LedgerGoalControl from './LedgerGoalControl';

export default function LedgerSummary({summary,month,goalMonth,onGoalClose}:{summary:IntegratedLedger;month:string;goalMonth?:string;onGoalClose?:()=>void}) {
  const [detailsMonth,setDetailsMonth]=useState<string|null>(null);
  const expanded=detailsMonth===month;
  const total=summary.personalExpense+summary.groupExpense;
  // Convert only the bounded percentage to Number; monetary totals stay exact BigInts.
  const personalPercent=total>0n?Number(summary.personalExpense*10000n/total)/100:0;
  return <View style={s.summary}>
    <LedgerGoalControl month={month} expense={summary.expense} requestedMonth={goalMonth} onRequestClose={onGoalClose}/>
    <View style={s.composition}>
      <Text style={s.sectionLabel}>소비 구성</Text>
      <View style={s.metrics}>
        <View style={s.source}><View style={s.sourceLabel}><View style={[s.dot,{backgroundColor:colors.positive}]}/><Text style={textStyles.secondary}>개인 지출</Text></View><AmountText value={0} formattedValue={formatWonAmount(summary.personalExpense)} tone="neutral" style={s.sourceAmount}/></View>
        <View style={[s.source,s.groupSource]}><View style={s.sourceLabel}><View style={[s.dot,{backgroundColor:'#3D83C4'}]}/><Text style={textStyles.secondary}>모임 내 부담금</Text></View><AmountText value={0} formattedValue={formatWonAmount(summary.groupExpense)} tone="neutral" style={s.sourceAmount}/></View>
      </View>
      <View accessible accessibilityLabel={`소비 구성: 개인 지출 ${formatWonAmount(summary.personalExpense)}, 모임 내 부담금 ${formatWonAmount(summary.groupExpense)}`} style={s.track}>
        {total>0n&&<><View style={{width:`${personalPercent}%`,backgroundColor:colors.positive}}/><View style={{width:`${100-personalPercent}%`,backgroundColor:'#3D83C4'}}/></>}
      </View>
    </View>
    <View style={s.overview}>
      <View style={s.metric}><Text style={textStyles.secondary}>수입</Text><AmountText value={0} formattedValue={formatWonAmount(summary.income)} tone="positive"/></View>
      <View style={s.metric}><Text style={textStyles.secondary}>수입 − 실질 소비</Text><AmountText value={0} formattedValue={formatWonAmount(summary.net)} tone={summary.net<0n?'negative':'neutral'}/></View>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`실질 소비 상세 정보 ${expanded?'접기':'보기'}`} accessibilityState={{expanded}} onPress={()=>setDetailsMonth(expanded?null:month)} style={({pressed})=>[s.toggle,pressed&&{opacity:.7}]}>
      <Text style={s.toggleLabel}>상세 정보 {expanded?'접기':'보기'}</Text><Ionicons name={expanded?'chevron-up-outline':'chevron-down-outline'} size={layout.iconSmall} color={colors.positive}/>
    </Pressable>
    {expanded&&<View style={s.details}>
      <View style={s.detail}><Text style={s.sectionLabel}>집계 월</Text><Text style={textStyles.body}>{Number(month.slice(0,4))}년 {Number(month.slice(5))}월</Text></View>
      <View style={s.detail}><Text style={s.sectionLabel}>모임에서 내가 결제한 금액</Text><AmountText value={0} formattedValue={formatWonAmount(summary.groupPaid)} tone="neutral"/><Text style={textStyles.secondary}>다른 사람의 몫을 대신 결제한 금액도 포함돼요.</Text></View>
      <View style={s.detail}><Text style={s.sectionLabel}>계산 기준</Text><Text style={textStyles.secondary}>실질 소비는 개인 지출과 모임 내 부담금의 합계예요. 정산 송수금은 수입·소비에 포함하지 않아요.</Text><Text style={textStyles.secondary}>수입에서 실질 소비를 뺀 금액은 실제 계좌 잔액과 달라요.</Text></View>
    </View>}
  </View>;
}
const s=StyleSheet.create({
  summary:{backgroundColor:colors.primarySoft,borderRadius:radius.card,padding:spacing.lg,gap:spacing.md},
  composition:{padding:spacing.md,borderRadius:radius.button,backgroundColor:colors.background,gap:spacing.sm},
  sectionLabel:{...textStyles.label},metrics:{flexDirection:'row',gap:spacing.md},source:{flex:1,minWidth:0,gap:spacing.xs},
  groupSource:{borderLeftWidth:layout.border,borderLeftColor:colors.border,paddingLeft:spacing.md},
  sourceLabel:{flexDirection:'row',alignItems:'center',gap:spacing.xs,flexWrap:'wrap'},dot:{width:spacing.sm,height:spacing.sm,borderRadius:radius.full},
  sourceAmount:{fontFamily:typography.semibold,fontSize:typography.size.subtitle},
  track:{height:spacing.sm,borderRadius:radius.full,backgroundColor:colors.border,overflow:'hidden',flexDirection:'row'},
  overview:{flexDirection:'row',gap:spacing.md},metric:{flex:1,minWidth:0,gap:spacing.xs},
  toggle:{alignSelf:'flex-end',minHeight:layout.touch,flexDirection:'row',alignItems:'center',gap:spacing.xs},toggleLabel:{...textStyles.label,color:colors.positive},
  details:{padding:spacing.lg,borderRadius:radius.button,backgroundColor:colors.background,gap:spacing.lg},detail:{gap:spacing.xs},
});
