import React,{useMemo} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import type {IntegratedEntry} from '../types/integrated-ledger';
import {colors,layout,opacity,radius,spacing,textStyles,typography} from '../../../shared/theme/tokens';
const {ledgerCalendar,compactCalendarAmount}=require('../utils/ledger-calendar');
const {formatWonAmount:won}=require('../../../shared/utils/won');
type Day={date:string;day:number;expense:bigint;income:bigint;count:number};
const weekdays=['일','월','화','수','목','금','토'];

export default function LedgerCalendar({month,entries,selected,today,onSelect}:{month:string;entries:IntegratedEntry[];selected:string;today:string;onSelect:(date:string)=>void}) {
  const cells:(Day|null)[]=useMemo(()=>ledgerCalendar(month,entries),[month,entries]);
  return <View style={s.calendar}>
    <View style={s.week}>{weekdays.map((day,index)=><Text key={day} style={[s.weekday,index===0&&s.sunday]}>{day}</Text>)}</View>
    {Array.from({length:cells.length/7},(_,week)=><View key={week} style={s.week}>{cells.slice(week*7,week*7+7).map((day,index)=>day?<Pressable key={day.date} accessibilityRole="button" accessibilityLabel={`${day.date}, 지출 ${won(day.expense)}, 수입 ${won(day.income)}, ${day.count}건${day.date===today?', 오늘':''}`} accessibilityState={{selected:day.date===selected,disabled:day.date>today}} disabled={day.date>today} onPress={()=>onSelect(day.date)} style={({pressed})=>[s.day,day.date===selected&&s.selected,day.date>today&&s.disabled,pressed&&{opacity:opacity.pressed}]}>
      <Text style={[s.number,index===0&&s.sunday,day.date===today&&s.today]}>{day.day}</Text>
      <Text numberOfLines={1} style={s.amount}>{day.expense?compactCalendarAmount(day.expense):' '}</Text>
      <View style={[s.incomeDot,!day.income&&s.invisible]}/>
    </Pressable>:<View key={`blank-${index}`} style={s.day}/>)}</View>)}
    <Text style={s.legend}>날짜별 지출 · 큰 금액은 만·억·조로 표시 / 초록 점은 수입{ '\n'}모임 지출은 내 부담금만 포함해요.</Text>
  </View>;
}
const s=StyleSheet.create({calendar:{gap:spacing.xs},week:{flexDirection:'row'},weekday:{...textStyles.secondary,flex:1,textAlign:'center',paddingVertical:spacing.sm},day:{flex:1,minWidth:0,minHeight:64,paddingVertical:spacing.xs,alignItems:'center',justifyContent:'center',gap:spacing.xs,borderRadius:radius.button,borderWidth:layout.border,borderColor:colors.transparent},selected:{backgroundColor:colors.primarySoft,borderColor:colors.positive},number:{...textStyles.label},sunday:{color:colors.error},today:{color:colors.positive,textDecorationLine:'underline'},amount:{fontFamily:typography.regular,fontSize:typography.size.caption,color:colors.textSecondary,fontVariant:typography.tabular},incomeDot:{height:4,width:4,borderRadius:radius.full,backgroundColor:colors.positive},invisible:{opacity:0},disabled:{opacity:opacity.disabled},legend:{...textStyles.secondary,marginTop:spacing.sm}});
