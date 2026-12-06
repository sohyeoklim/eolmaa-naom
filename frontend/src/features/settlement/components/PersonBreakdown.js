import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {colors,layout,radius,spacing,textStyles,typography} from '../../../shared/theme/tokens';
const {settlementReceipt}=require('../utils/settlement-receipt');
const {formatWonAmount:won}=require('../../../shared/utils/won');

function Money({amount,signed=false,large=false}) {
  const value=BigInt(amount),tone=value<0n?colors.negative:value>0n&&signed?colors.positive:colors.textPrimary;
  const text=signed&&value>0n?`+${won(value)}`:won(value);
  return <Text style={[s.money,large&&s.large,{color:tone}]}>{text}</Text>;
}

export function PersonBreakdown({event,personId,result,isSelf=false,onOpenExpense}) {
  const [expanded,setExpanded]=useState(isSelf);
  const person=event.people.find(person=>person.id===personId);
  const name=id=>event.people.find(person=>person.id===id)?.name||'알 수 없음';
  const receipt=expanded?settlementReceipt(event,personId,result):null;
  const expenseRow=(row,paid)=> <Pressable key={row.id} accessibilityRole="button" accessibilityLabel={`${row.name}, ${paid?'결제한 금액':'내야 할 돈'} ${won(row.amount)}, 지출 상세 보기`} onPress={()=>onOpenExpense(row.id)} style={({pressed})=>[s.expense,pressed&&s.pressed]}>
    <View style={s.row}><Text style={[s.label,s.grow]}>{row.name}</Text><Money amount={paid?row.amount:-BigInt(row.amount)} signed/></View>
    <Text style={s.caption}>{row.date} · 전체 {won(row.total)}{paid?'':` · ${row.payer} 결제`}</Text>
    {!paid&&row.details.map((detail,index)=><Text key={index} style={s.caption}>{detail}</Text>)}
    <Text style={s.link}>지출 상세 보기 ›</Text>
  </Pressable>;
  return <View>
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} accessibilityLabel={`${isSelf?'내':person?.name+'님의'} 정산 계산서 ${expanded?'접기':'보기'}`} onPress={()=>setExpanded(value=>!value)} style={({pressed})=>[s.toggle,pressed&&s.pressed]}>
      <Text style={[s.label,s.grow]}>{expanded?'계산서 접기':'계산서 보기'}</Text><Ionicons name={expanded?'chevron-up-outline':'chevron-down-outline'} size={layout.icon} color={colors.positive}/>
    </Pressable>
    {receipt&&<View style={s.receipt}>
      <View style={s.section}>
        <Text accessibilityRole="header" style={s.heading}>{isSelf?'내가 내야 할 돈':`${person.name}님이 내야 할 돈`}</Text>
        <Text style={s.caption}>각 지출에서 나눠 내는 몫이에요.</Text>
        {receipt.owedRows.length?receipt.owedRows.map(row=>expenseRow(row,false)):<Text style={s.caption}>내야 할 지출이 없어요.</Text>}
        <View style={s.total}><Text style={[s.label,s.grow]}>합계</Text><Money amount={-receipt.owed} signed/></View>
      </View>
      <View style={s.section}>
        <Text accessibilityRole="header" style={s.heading}>{isSelf?'내가 결제한 금액':`${person.name}님이 결제한 금액`}</Text>
        <Text style={s.caption}>직접 낸 결제금액 전체를 더해요. 본인 몫은 위에서 이미 뺐어요.</Text>
        {receipt.paidRows.length?receipt.paidRows.map(row=>expenseRow(row,true)):<Text style={s.caption}>직접 결제한 지출이 없어요.</Text>}
        <View style={s.total}><Text style={[s.label,s.grow]}>합계</Text><Money amount={receipt.paid} signed/></View>
      </View>
      {(receipt.sent>0n||receipt.received>0n)&&<View style={s.section}>
        <Text accessibilityRole="header" style={s.heading}>이미 주고받은 정산금</Text>
        {receipt.sent>0n&&<View style={s.row}><Text style={[s.caption,s.grow]}>이미 보낸 금액</Text><Money amount={receipt.sent} signed/></View>}
        {receipt.received>0n&&<View style={s.row}><Text style={[s.caption,s.grow]}>이미 받은 금액</Text><Money amount={-receipt.received} signed/></View>}
        <Text style={s.caption}>입금 확인된 기록만 반영해요. 확인을 취소한 기록은 제외했어요.</Text>
      </View>}
      <View style={s.result} accessibilityLiveRegion="polite">
        <Text accessibilityRole="header" style={s.heading}>최종 정산 결과</Text>
        {!event.closed&&<Text style={s.caption}>현재까지 기록한 지출 기준이에요.</Text>}
        <View style={s.row}><Text style={[s.caption,s.grow]}>결제한 금액 − 내야 할 돈</Text><Money amount={receipt.paid-receipt.owed} signed/></View>
        {(receipt.sent>0n||receipt.received>0n)&&<Text style={s.caption}>여기에 이미 보낸 금액을 더하고, 이미 받은 금액을 뺐어요.</Text>}
        <View style={s.row}><Text style={[s.label,s.grow]}>보낼 돈</Text><Money amount={receipt.payable} large/></View>
        <View style={s.row}><Text style={[s.label,s.grow]}>받을 돈</Text><Money amount={receipt.receivable} large/></View>
        {receipt.transfers.length?receipt.transfers.map((transfer,index)=><View key={`${transfer.from}:${transfer.to}:${index}`} style={s.row}>
          <Text style={[s.label,s.grow]}>{transfer.from===personId?`${name(transfer.to)}님에게 보낼 돈`:`${name(transfer.from)}님에게 받을 돈`}</Text><Money amount={transfer.amount}/>
        </View>):<Text style={s.label}>현재 남은 정산금이 없어요.</Text>}
        {!!receipt.payable&&!!receipt.receivable&&<Text style={s.caption}>서로 다른 멤버와 보낼 돈과 받을 돈이 각각 남아 있어요.</Text>}
      </View>
    </View>}
  </View>;
}

const s=StyleSheet.create({receipt:{gap:spacing.xl,paddingTop:spacing.md},section:{gap:spacing.sm},heading:{...textStyles.label,fontSize:typography.size.subtitle},label:{...textStyles.label},caption:{...textStyles.secondary},grow:{flex:1,minWidth:0},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,flexWrap:'wrap'},money:{...textStyles.label,fontVariant:typography.tabular,flexShrink:1,textAlign:'right'},large:{fontSize:typography.size.subtitle},expense:{gap:spacing.xs,paddingVertical:spacing.md,borderBottomWidth:layout.border,borderColor:colors.border},total:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,flexWrap:'wrap',paddingTop:spacing.sm},result:{gap:spacing.md,padding:spacing.md,borderRadius:radius.card,backgroundColor:colors.primarySoft},link:{...textStyles.secondary,color:colors.positive},toggle:{flexDirection:'row',alignItems:'center',gap:spacing.sm,minHeight:layout.touch,paddingVertical:spacing.sm},pressed:{backgroundColor:colors.surface}});
