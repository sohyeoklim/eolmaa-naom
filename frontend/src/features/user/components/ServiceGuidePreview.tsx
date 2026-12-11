import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {colors,layout,radius,spacing,textStyles,typography} from '../../../shared/theme/tokens';
import type {GuideFeatureId} from '../utils/service-guide';
import {welcomeSettlementExample} from '../utils/service-guide';
const {settle}=require('../../settlement/utils/settlement');

function SampleRow({label,value,positive=false}:{label:string;value:string;positive?:boolean}) {
  return <View style={s.amountRow}><Text style={[s.small,s.rowLabel]}>{label}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={[s.value,positive&&s.positive]}>{value}</Text></View>;
}

export default function ServiceGuidePreview({feature}:{feature:GuideFeatureId|'hero'}) {
  const example=welcomeSettlementExample;
  const transfers=feature==='hero'?settle(example.people,example.expenses).transfers:[];
  const name=(id:string)=>example.people.find(person=>person.id===id)?.name;
  return <View style={s.card}>
    <View style={s.row}><Text style={s.label}>{feature==='hero'?'셋이 따로 결제한 하루':feature==='group'?'금요일 저녁 모임':feature==='travel'?'일본 여행 · 2일차':feature==='ledger'?'나의 소비 달력':feature==='friends'?'친구에서 모임으로':'최근 6개월 소비'}</Text><Text style={s.sample}>예시 화면</Text></View>
    {feature==='hero'?<>
      {example.expenses.map(expense=><SampleRow key={expense.id} label={`${expense.name} · ${name(expense.payer)} 결제`} value={`${expense.amount.toLocaleString('ko-KR')}원`}/>)}
      <Text style={s.hint}>식사·카페는 셋이, 택시는 가람·나래만 나눠요.</Text>
      <View style={s.divider}/>
      <Text style={s.label}>정산해서 보낼 돈</Text>
      {transfers.map((transfer:{from:string;to:string;amount:number})=><SampleRow key={`${transfer.from}:${transfer.to}`} label={`${name(transfer.from)} → ${name(transfer.to)}`} value={`${transfer.amount.toLocaleString('ko-KR')}원`} positive/>)}
      <View style={s.note}><Ionicons name="copy-outline" color={colors.positive} size={layout.icon}/><Text style={[s.small,s.flex]}>정산 내역을 복사해 카톡에 붙여넣을 수 있어요.</Text></View>
    </>:feature==='group'?<>
      <SampleRow label="저녁 식사 · 4명" value="120,000원"/>
      <SampleRow label="카페 · 3명" value="18,000원"/>
      <View style={s.divider}/>
      <SampleRow label="가람 → 나" value="36,000원" positive/>
      <Text style={s.hint}>지출마다 함께한 사람끼리 나눠요.</Text>
    </>:feature==='travel'?<>
      <Text style={s.small}>저녁 식사 · 현지 통화로 기록</Text>
      <Text style={s.total}>¥ 6,000</Text>
      <SampleRow label="예시 환율 · 1엔 = 9원" value="54,000원"/>
      <View style={s.divider}/>
      <SampleRow label="3명이 균등하게 나누면" value="1인 18,000원" positive/>
      <Text style={s.hint}>입력한 외화는 원화로 환산해 정산해요.</Text>
    </>:feature==='ledger'?<>
      <View style={s.week}>{['월','화','수','목','금','토','일'].map(day=><Text key={day} style={s.dayLabel}>{day}</Text>)}</View>
      <View style={s.week}>{[12,13,14,15,16,17,18].map(day=><View key={day} style={[s.day,day===14&&s.selectedDay]}><Text style={s.dayNumber}>{day}</Text>{day===14&&<Text style={s.dayAmount}>3.5만</Text>}</View>)}</View>
      <View style={s.divider}/>
      <SampleRow label="개인 지출 · 커피" value="5,000원"/>
      <SampleRow label="모임 · 내 부담금" value="30,000원"/>
      <Text style={s.hint}>날짜를 누르면 그날의 기록을 함께 봐요.</Text>
    </>:feature==='friends'?<>
      <View style={s.friendGroup}><Text style={s.label}>대학 동기</Text><View style={s.names}>{['나','가람','나래'].map(name=><View key={name} style={s.nameChip}><Text style={s.small}>{name}</Text></View>)}</View></View>
      <Ionicons name="arrow-down-outline" size={layout.icon} color={colors.textSecondary} style={s.arrow}/>
      <View style={s.metrics}><View style={s.destination}><Text style={s.label}>동기 송년회</Text><Text style={s.small}>모임 지출·정산</Text></View><View style={s.destination}><Text style={s.label}>제주 여행</Text><Text style={s.small}>여행 경비·정산</Text></View></View>
      <Text style={s.hint}>같은 친구들과도 모임별로 따로 관리해요.</Text>
    </>:<>
      <View accessible accessibilityLabel="예시 월별 소비: 7월 30만 원, 8월 42만 원, 9월 35만 원, 10월 48만 원, 11월 38만 원, 12월 45만 원" style={s.chart}>
        {[30,42,35,48,38,45].map((amount,index)=><View key={index} style={s.barColumn}><View style={[s.bar,{height:amount*1.6,backgroundColor:index===5?colors.positive:'#B9DCCD'}]}/><Text style={s.small}>{index+7}월</Text></View>)}
      </View>
      <View style={s.divider}/>
      <SampleRow label="개인 지출" value="300,000원"/>
      <SampleRow label="모임 내 부담금" value="150,000원" positive/>
    </>}
  </View>;
}

const s=StyleSheet.create({
  card:{backgroundColor:colors.background,borderRadius:radius.card+4,padding:spacing.lg,gap:spacing.md,borderWidth:layout.border,borderColor:colors.border,width:'100%'},
  row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:spacing.sm,flexWrap:'wrap'},
  amountRow:{flexDirection:'row',alignItems:'center',gap:spacing.sm},rowLabel:{flex:1,minWidth:0},
  label:{...textStyles.label},small:{...textStyles.secondary},value:{...textStyles.label,width:'44%',textAlign:'right',fontVariant:typography.tabular},positive:{color:'#23775D'},
  sample:{...textStyles.secondary,fontSize:typography.size.caption,backgroundColor:colors.surface,paddingHorizontal:spacing.sm,paddingVertical:spacing.xs,borderRadius:radius.full},
  total:{...textStyles.title,fontSize:32,lineHeight:42},divider:{height:layout.border,backgroundColor:colors.border},
  metrics:{flexDirection:'row',gap:spacing.sm,flexWrap:'wrap'},
  note:{flexDirection:'row',alignItems:'center',gap:spacing.sm,backgroundColor:colors.primarySoft,padding:spacing.md,borderRadius:radius.button},flex:{flex:1},hint:{...textStyles.secondary,lineHeight:20},
  week:{flexDirection:'row'},dayLabel:{...textStyles.secondary,flex:1,textAlign:'center'},day:{flex:1,minHeight:52,alignItems:'center',paddingVertical:spacing.sm,gap:spacing.xs,borderRadius:radius.button},dayNumber:{...textStyles.label},selectedDay:{backgroundColor:colors.primarySoft},dayAmount:{fontFamily:typography.semibold,fontSize:10,color:'#23775D'},
  friendGroup:{backgroundColor:colors.surface,padding:spacing.md,borderRadius:radius.button,gap:spacing.sm},names:{flexDirection:'row',gap:spacing.sm,flexWrap:'wrap'},nameChip:{backgroundColor:colors.background,paddingHorizontal:spacing.md,paddingVertical:spacing.xs,borderRadius:radius.full},
  arrow:{alignSelf:'center'},destination:{flex:1,minWidth:105,gap:spacing.xs,padding:spacing.sm,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button},
  chart:{flexDirection:'row',gap:spacing.sm,alignItems:'flex-end',height:112},barColumn:{flex:1,alignItems:'center',gap:spacing.sm},bar:{width:'100%',maxWidth:28,borderTopLeftRadius:4,borderTopRightRadius:4},
});
