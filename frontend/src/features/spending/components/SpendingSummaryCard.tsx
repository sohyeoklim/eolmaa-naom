import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {AmountText} from '../../../shared/components/ui';
import {colors,layout,radius,spacing,textStyles,typography} from '../../../shared/theme/tokens';
const {formatWonAmount:won}=require('../../../shared/utils/won');

type Summary={amount:bigint;personalExpense:bigint;groupExpense:bigint;paid:bigint;count:number;groupCount:number};
type Range={start:string;end:string;label:string;comparison?:{start:string;end:string;label:string}|null};
type Props={summary:Summary;range:Range;previous:{amount:bigint}|null;source:'all'|'personal'|'group'};
const groupColor='#3D83C4';

export default function SpendingSummaryCard({summary,range,previous,source}:Props){
  const [expanded,setExpanded]=useState(false);
  const difference=previous?BigInt(summary.amount)-BigInt(previous.amount):0n;
  const combined=BigInt(summary.personalExpense)+BigInt(summary.groupExpense);
  const personalPercent=combined?Number(BigInt(summary.personalExpense)*10000n/combined)/100:0;
  const title=source==='personal'?'개인 소비 금액':source==='group'?'모임의 내 소비 금액':'전체 소비 금액';
  const comparison=previous&&range.comparison;
  return <View style={s.card} accessibilityLiveRegion="polite">
    <View style={s.heading}><Text style={textStyles.label}>{title}</Text><Text style={s.period}>{range.label}</Text></View>
    <AmountText value={0} formattedValue={won(summary.amount)} tone="neutral" large/>
    {comparison&&<View style={s.change}>
      <Ionicons name={difference>0n?'arrow-up-outline':difference<0n?'arrow-down-outline':'remove-outline'} size={layout.iconSmall} color={difference>0n?colors.negative:difference<0n?colors.positive:colors.textSecondary}/>
      <Text style={[textStyles.secondary,s.grow]}>{comparison.label}보다 <Text style={[s.delta,{color:difference>0n?colors.negative:difference<0n?colors.positive:colors.textSecondary}]}>{difference===0n?'같아요':`${won(difference<0n?-difference:difference)} ${difference>0n?'더 썼어요':'덜 썼어요'}`}</Text></Text>
    </View>}
    {source==='all'&&<View style={s.composition}>
      <View accessible accessibilityLabel={`개인 소비 ${won(summary.personalExpense)}, 모임 내 부담 ${won(summary.groupExpense)}`} style={s.track}>
        {combined>0n&&<><View style={{width:`${personalPercent}%`,backgroundColor:colors.positive}}/><View style={{width:`${100-personalPercent}%`,backgroundColor:groupColor}}/></>}
      </View>
      <View style={s.sources}>
        <View style={s.source}><View style={s.sourceLabel}><View style={[s.dot,{backgroundColor:colors.positive}]}/><Text style={textStyles.secondary}>개인 소비</Text></View><AmountText value={0} formattedValue={won(summary.personalExpense)} tone="neutral"/></View>
        <View style={[s.source,s.groupSource]}><View style={s.sourceLabel}><View style={[s.dot,{backgroundColor:groupColor}]}/><Text style={textStyles.secondary}>모임 내 부담</Text></View><AmountText value={0} formattedValue={won(summary.groupExpense)} tone="neutral"/></View>
      </View>
    </View>}
    <View style={s.footer}>
      <Text style={textStyles.secondary}>지출 {summary.count}건{source!=='personal'?` · 모임 ${summary.groupCount}개`:''}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{expanded}} accessibilityLabel={`집계 기준 ${expanded?'접기':'보기'}`} onPress={()=>setExpanded(value=>!value)} style={({pressed})=>[s.toggle,pressed&&{opacity:.7}]}>
        <Text style={s.toggleLabel}>집계 기준 {expanded?'접기':'보기'}</Text><Ionicons name={expanded?'chevron-up-outline':'chevron-down-outline'} size={layout.iconSmall} color={colors.positive}/>
      </Pressable>
    </View>
    {expanded&&<View style={s.details}>
      <View style={s.detail}><Text style={textStyles.secondary}>조회 기간</Text><Text style={textStyles.body}>{range.start||'기록 시작'} ~ {range.end}</Text></View>
      {comparison&&<View style={s.detail}><Text style={textStyles.secondary}>비교 기간 · 소비액</Text><Text style={textStyles.body}>{comparison.start} ~ {comparison.end}</Text><AmountText value={0} formattedValue={won(previous!.amount)} tone="neutral"/></View>}
      <View style={s.detail}><Text style={textStyles.secondary}>내가 결제한 금액</Text><AmountText value={0} formattedValue={won(summary.paid)} tone="neutral"/><Text style={textStyles.secondary}>다른 사람 몫을 대신 결제한 금액도 포함돼요.</Text></View>
      <View style={s.detail}><Text style={textStyles.secondary}>소비 집계 기준</Text><Text style={textStyles.body}>{source==='personal'?'선택한 기간·카테고리의 개인 지출을 합산해요.':source==='group'?'선택한 기간·모임·카테고리에서 내가 부담한 금액을 합산해요.':'선택한 기간·필터의 개인 지출과 모임 내 부담액을 합산해요.'}</Text><Text style={textStyles.secondary}>수입과 정산 송수금은 소비에 포함하지 않아요.</Text></View>
    </View>}
  </View>;
}

const s=StyleSheet.create({
  card:{gap:spacing.lg,padding:spacing.xl,borderRadius:radius.card,backgroundColor:colors.primarySoft},
  heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,flexWrap:'wrap'},
  period:{...textStyles.secondary,paddingHorizontal:spacing.sm,paddingVertical:spacing.xs,borderRadius:radius.full,backgroundColor:colors.background},
  change:{flexDirection:'row',alignItems:'center',gap:spacing.xs},grow:{flex:1},delta:{fontFamily:typography.semibold},
  composition:{gap:spacing.md},track:{height:spacing.sm,borderRadius:radius.full,overflow:'hidden',backgroundColor:colors.border,flexDirection:'row'},
  sources:{flexDirection:'row',gap:spacing.lg},source:{flex:1,minWidth:0,gap:spacing.xs},groupSource:{borderLeftWidth:layout.border,borderLeftColor:colors.border,paddingLeft:spacing.lg},
  sourceLabel:{flexDirection:'row',alignItems:'center',gap:spacing.xs,flexWrap:'wrap'},dot:{width:spacing.sm,height:spacing.sm,borderRadius:radius.full},
  footer:{borderTopWidth:layout.border,borderTopColor:colors.border,paddingTop:spacing.sm,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,flexWrap:'wrap'},
  toggle:{minHeight:layout.touch,flexDirection:'row',alignItems:'center',gap:spacing.xs},toggleLabel:{...textStyles.label,color:colors.positive},
  details:{gap:spacing.lg,padding:spacing.lg,borderRadius:radius.button,backgroundColor:colors.background},detail:{gap:spacing.xs},
});
