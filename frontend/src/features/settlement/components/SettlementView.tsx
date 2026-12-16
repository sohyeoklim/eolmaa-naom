import React from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { AmountText, Avatar, Button } from '../../../shared/components/ui';
import { PersonBreakdown } from './PersonBreakdown';
import { Banner } from '../../../shared/components/feedback';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';
const {settlementMemberCards}=require('../utils/settlement-member-cards');
const {canEditGroup}=require('../../group/utils/shared-groups');
const {formatWonAmount:won}=require('../../../shared/utils/won');
const {displayDate}=require('../../../shared/utils/display-date');

export default function SettlementView({event,result,currentMemberId,onOpenExpense,onRecord,onVoid,onFinalize,finalizing=false,pendingPayment,paymentError,onRetryPayment,blocked=false}:any) {
  const owner=canEditGroup(event);
  const editable=owner&&event.closed&&!event.settlementFinalized;
  const name=(id:string)=>event.people.find((person:any)=>person.id===id)?.name||'알 수 없음';
  const cards=settlementMemberCards(event,result,currentMemberId);
  const self=cards.find((card:any)=>card.id===currentMemberId);
  const others=cards.filter((card:any)=>card.id!==self?.id);
  const isSavingTransfer=(item:any)=>pendingPayment?.transfer?.from===item.from&&pendingPayment.transfer.to===item.to;
  const totalExpense=event.expenses.reduce((sum:bigint,expense:any)=>sum+BigInt(expense.amount),0n);
  const remaining=result.transfers.reduce((sum:bigint,transfer:any)=>sum+BigInt(transfer.amount),0n);
  const sections=[
    ...(self?[{title:'내 정산',data:[self]}]:[]),
    ...(others.length?[{title:self?'다른 멤버의 정산':'멤버별 정산',data:others}]:[]),
  ];
  const guidance=event.settlementFinalized?'정산이 완료되어 지출과 입금 기록이 잠겼어요.'
    :!event.closed?owner?'현재까지 기록한 지출 기준이에요. 지출을 모두 기록했다면 모임의 ‘정산하기’를 눌러주세요.':'현재까지 기록한 지출 기준이에요. 총무가 정산을 시작하면 송금할 금액을 확인해 주세요.'
    :!result.transfers.length?owner?'남은 송금이 없어요. 아래 ‘정산 완료’를 눌러 내역을 확정해 주세요.':'남은 송금이 없어요. 총무가 정산을 완료하면 내역이 확정돼요.'
    :owner?'실제 송금이 끝난 항목의 ‘입금 확인’을 눌러주세요. 버튼으로 돈이 송금되지는 않아요.'
    :self?.payable?'내 정산 카드의 금액을 송금한 뒤 총무에게 알려주세요. 입금 확인은 총무가 기록해요.':'받을 돈과 보낼 돈을 확인해 주세요. 입금 확인과 취소는 총무가 기록해요.';
  return <View style={s.viewport}>
    {editable&&paymentError&&<View style={s.notice}><Banner message={paymentError.conflict?'송금 내역이 바뀌었어요. 최신 금액과 입금 기록을 확인해 주세요.':'입금 기록을 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'}
      onRetry={onRetryPayment} actionLabel={paymentError.conflict?'최신 내역 불러오기':'다시 시도'}/></View>}
    <SectionList sections={sections} stickySectionHeadersEnabled={false} contentContainerStyle={s.content} keyExtractor={item=>item.id}
    ListHeaderComponent={<View style={s.hero}>
      <Text style={s.caption}>{event.name}</Text>
      <Text style={s.title}>{event.settlementFinalized?'정산 완료':event.closed?'정산 내역':'중간 정산'}</Text>
      {self&&<View style={s.moneyColumns}>
        <View style={s.moneyColumn}><Text style={s.label}>내가 받을 돈</Text><AmountText value={0} formattedValue={won(self.receivable)} tone={self.receivable?'positive':'neutral'} large style={s.money}/></View>
        <View style={s.moneyColumn}><Text style={s.label}>내가 보낼 돈</Text><AmountText value={0} formattedValue={won(self.payable)} tone={self.payable?'negative':'neutral'} large style={s.money}/></View>
      </View>}
      <Text style={s.caption}>모임 전체 지출 {won(totalExpense)}</Text>
      <Text style={s.caption}>지출 {event.expenses.length}건 · 멤버 {event.people.length}명</Text>
      <View style={s.guide} accessibilityLiveRegion="polite">
        <Text style={s.label}>모임 전체 남은 송금 {result.transfers.length}건 · {won(remaining)}</Text>
        <Text style={s.caption}>{guidance}</Text>
      </View>
      {!self&&<Text style={s.caption}>내 멤버가 연결되지 않았어요. 아래에서 멤버별 정산을 확인해 주세요.</Text>}
    </View>}
    renderSectionHeader={({section})=><Text accessibilityRole="header" style={s.section}>{section.title}</Text>}
    renderItem={({item})=><View style={s.card}>
      <View style={s.row}><Avatar name={item.name}/><View style={s.grow}><Text style={s.label}>{item.name}{item.id===self?.id?' · 나':''}</Text>{!item.receivable&&!item.payable&&<Text style={s.caption}>남은 정산금 없음</Text>}</View></View>
      <View style={s.moneyColumns}>
        <View style={s.moneyColumn}><Text style={s.caption}>받을 돈</Text><AmountText value={0} formattedValue={won(item.receivable)} tone={item.receivable?'positive':'neutral'} style={s.money}/></View>
        <View style={s.moneyColumn}><Text style={s.caption}>보낼 돈</Text><AmountText value={0} formattedValue={won(item.payable)} tone={item.payable?'negative':'neutral'} style={s.money}/></View>
      </View>
      {item.transfers.length>0&&<View style={s.movements}>
        <Text style={s.label}>{event.closed?'남은 송금':'현재 기준 보낼 금액'}</Text>
        {item.transfers.map((transfer:any)=><View key={JSON.stringify([transfer.from,transfer.to])} style={s.transfer}>
          <View style={s.row}><Text style={[s.label,s.grow]}>{name(transfer.from)} → {name(transfer.to)}</Text><AmountText value={transfer.amount} tone="neutral"/></View>
          {editable&&<Button accessibilityLabel={`${name(transfer.from)} → ${name(transfer.to)} ${won(transfer.amount)} 입금 확인`} busy={isSavingTransfer(transfer)} disabled={blocked||!!pendingPayment||finalizing} onPress={()=>onRecord(transfer)}>{isSavingTransfer(transfer)?'입금 확인 저장 중…':'입금 확인'}</Button>}
        </View>)}
      </View>}
      {!item.transfers.length&&(item.receivable>0||item.payable>0)&&<Text style={s.caption}>송금 내역과 입금 확인은 {self?'내 정산 또는 ':''}보내는 멤버의 카드에서 확인해 주세요.</Text>}
      {item.payments.length>0&&<View style={s.movements}>
        <Text style={s.label}>입금 확인 기록</Text>
        {item.payments.map((payment:any)=><View key={payment.id} style={s.transfer}>
          <View style={s.row}><Text style={[s.label,s.grow]}>{name(payment.from)} → {name(payment.to)}</Text><AmountText value={payment.amount} tone="neutral"/></View>
          <Text style={s.caption}>{payment.kind==='interim'?'중간 정산':payment.kind==='final'?'정산':'송금'} · {payment.voided?'확인 취소':'입금 확인됨'} · {displayDate(payment.at,{time:true})}</Text>
          {editable&&!payment.voided&&<Button variant="ghost" busy={pendingPayment?.paymentId===payment.id} disabled={blocked||!!pendingPayment||finalizing} onPress={()=>onVoid(payment.id)} accessibilityLabel={`${name(payment.from)} → ${name(payment.to)} ${won(payment.amount)} 입금 확인 취소`}>{pendingPayment?.paymentId===payment.id?'입금 취소 저장 중…':'잘못 확인한 기록 취소'}</Button>}
        </View>)}
      </View>}
      <PersonBreakdown key={`${event.id}:${item.id}:${item.id===self?.id}`} event={event} personId={item.id} result={result} isSelf={item.id===self?.id} onOpenExpense={onOpenExpense}/>
    </View>}
    ListFooterComponent={<View style={s.footer}>
      {editable&&<Text style={s.caption}>입금 확인은 실제 송금이 끝난 뒤 기록해 주세요. 정산 완료 전에는 잘못 확인한 기록을 취소할 수 있어요.</Text>}
      {editable&&result.transfers.length===0&&onFinalize&&<Button busy={finalizing} disabled={blocked||!!pendingPayment} onPress={onFinalize}>정산 완료</Button>}
    </View>}
  /></View>;
}
const s=StyleSheet.create({moneyColumns:{flexDirection:'row',gap:spacing.md},moneyColumn:{flex:1,minWidth:0,gap:spacing.xs},money:{fontSize:20,lineHeight:28,maxWidth:'100%'},viewport:{flex:1},notice:{width:'100%',maxWidth:layout.content,alignSelf:'center',paddingHorizontal:spacing.xl,paddingTop:spacing.md},content:{padding:spacing.xl,paddingBottom:spacing.xxl,maxWidth:layout.content,width:'100%',alignSelf:'center'},hero:{padding:spacing.xl,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,backgroundColor:colors.surface,gap:spacing.sm},guide:{gap:spacing.sm,padding:spacing.md,borderRadius:radius.card,backgroundColor:colors.primarySoft},caption:{...textStyles.secondary},title:{...textStyles.title},section:{...textStyles.label,marginTop:spacing.xl,marginBottom:spacing.md},card:{padding:spacing.lg,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,marginBottom:spacing.md,gap:spacing.md},row:{flexDirection:'row',alignItems:'center',gap:spacing.md,flexWrap:'wrap'},grow:{flex:1,minWidth:0,gap:spacing.xs},label:{...textStyles.label},movements:{gap:spacing.sm},transfer:{gap:spacing.sm,padding:spacing.md,borderRadius:radius.card,backgroundColor:colors.surface},footer:{marginTop:spacing.xl,gap:spacing.md}});
