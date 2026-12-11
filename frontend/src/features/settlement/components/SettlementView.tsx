import React from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { AmountText, Avatar, Button } from '../../../shared/components/ui';
import { PersonBreakdown } from './PersonBreakdown';
import { Banner } from '../../../shared/components/feedback';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';
const {transferAmounts}=require('../utils/settlement');
const {canEditGroup}=require('../../group/utils/shared-groups');
const {formatWonAmount:won}=require('../../../shared/utils/won');
const {displayDate}=require('../../../shared/utils/display-date');

export default function SettlementView({event,result,currentMemberId,onOpenExpense,onRecord,onVoid,onCopy,onFinalize,finalizing=false,pendingPayment,paymentError,onRetryPayment,blocked=false}:any) {
  const owner=canEditGroup(event);
  const editable=owner&&event.closed&&!event.settlementFinalized;
  const name=(id:string)=>event.people.find((person:any)=>person.id===id)?.name||'알 수 없음';
  const interim=event.payments.filter((payment:any)=>payment.kind==='interim');
  const other=event.payments.filter((payment:any)=>payment.kind!=='interim');
  const movements=Object.fromEntries(event.people.map((person:any)=>[person.id,transferAmounts(result.transfers,person.id)]));
  const isSavingTransfer=(item:any)=>pendingPayment?.transfer?.from===item.from&&pendingPayment.transfer.to===item.to;
  const self=event.people.find((person:any)=>person.id===currentMemberId);
  const others=event.people.filter((person:any)=>person.id!==self?.id);
  const totalExpense=event.expenses.reduce((sum:bigint,expense:any)=>sum+BigInt(expense.amount),0n);
  const remaining= result.transfers.reduce((sum:bigint,transfer:any)=>sum+BigInt(transfer.amount),0n);
  const sections=[
    ...(self?[{title:'내 정산 계산서',kind:'person',data:[self]}]:[]),
    ...(others.length?[{title:self?'다른 멤버의 정산':'멤버별 정산 계산서',kind:'person',data:others}]:[]),
    {title:event.closed?'남은 송금':'현재 기준 보낼 금액',kind:'transfer',data:result.transfers},
    ...(interim.length?[{title:'기존 중간정산 기록',kind:'interim',data:[...interim].reverse()}]:[]),
    ...(other.length?[{title:'그 외 확인된 송금',kind:'payment',data:[...other].reverse()}]:[]),
  ];
  return <View style={s.viewport}>
    {editable&&paymentError&&<View style={s.notice}><Banner message={paymentError.conflict?'송금 내역이 바뀌었어요. 최신 금액과 입금 기록을 확인해 주세요.':'입금 기록을 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'}
      onRetry={onRetryPayment} actionLabel={paymentError.conflict?'최신 내역 불러오기':'다시 시도'}/></View>}
    <SectionList sections={sections} stickySectionHeadersEnabled={false} contentContainerStyle={s.content} keyExtractor={(item,index)=>item.id||`${item.from}-${item.to}-${index}`}
    ListHeaderComponent={<View style={s.hero}>
      <Text style={s.caption}>{event.name} · {event.closed?'최종 정산 결과':'중간정산'}</Text>
      <Text style={s.title}>{event.settlementFinalized?'정산 완료':event.closed?'정산 계산서':'중간정산 내역'}</Text>
      {self&&<View style={s.moneyColumns}>
        <View style={s.moneyColumn}><Text style={s.label}>내가 받을 돈</Text><AmountText value={0} formattedValue={won(movements[self.id].receivable)} tone={movements[self.id].receivable?'positive':'neutral'} large style={s.money}/></View>
        <View style={s.moneyColumn}><Text style={s.label}>내가 보낼 돈</Text><AmountText value={0} formattedValue={won(movements[self.id].payable)} tone={movements[self.id].payable?'negative':'neutral'} large style={s.money}/></View>
      </View>}
      <Text style={s.caption}>모임 전체 지출 {won(totalExpense)}</Text>
      <Text style={s.caption}>지출 {event.expenses.length}건 · 멤버 {event.people.length}명</Text>
      <Text style={s.caption}>모임 전체 남은 송금 {result.transfers.length}건 · {won(remaining)}</Text>
      {!self&&<Text style={s.caption}>내 멤버가 연결되지 않았어요. 아래에서 멤버별 정산을 확인해 주세요.</Text>}
      {!event.closed&&<Text style={s.caption}>지금까지 기록한 지출 기준으로 계산한 내역이에요.</Text>}
      {event.settlementFinalized&&<Text style={s.caption}>정산이 확정되어 지출과 입금 기록이 잠겼어요.</Text>}
      {event.closed&&!owner&&!event.settlementFinalized&&<Text style={s.caption}>멤버는 조회만 가능해요. 입금 확인과 취소는 총무가 기록해요.</Text>}
    </View>}
    renderSectionHeader={({section})=><View><Text style={s.section}>{section.title}</Text></View>}
    renderItem={({item,section})=>section.kind==='transfer'?<View style={s.card}>
      <View style={s.row}><View style={s.grow}><Text style={s.negative}>{name(item.from)} →</Text><Text style={s.positive}>{name(item.to)}</Text></View><AmountText value={-item.amount}/></View>
      {editable&&<Button variant="ghost" busy={isSavingTransfer(item)} disabled={!!pendingPayment||finalizing} onPress={()=>onRecord(item)}>{isSavingTransfer(item)?'입금 확인 저장 중…':'입금 확인'}</Button>}
    </View>:section.kind==='person'?<View style={s.card}>
      <View style={s.row}><Avatar name={item.name}/><View style={s.grow}><Text style={s.label}>{item.name}{item.id===self?.id?' · 나':''}</Text>{!movements[item.id].receivable&&!movements[item.id].payable&&<Text style={s.caption}>남은 정산금 없음</Text>}</View></View>
      <View style={s.moneyColumns}>
        <View style={s.moneyColumn}><Text style={s.caption}>받을 돈</Text><AmountText value={0} formattedValue={won(movements[item.id].receivable)} tone={movements[item.id].receivable?'positive':'neutral'} style={s.money}/></View>
        <View style={s.moneyColumn}><Text style={s.caption}>보낼 돈</Text><AmountText value={0} formattedValue={won(movements[item.id].payable)} tone={movements[item.id].payable?'negative':'neutral'} style={s.money}/></View>
      </View>
      <PersonBreakdown key={`${event.id}:${item.id}:${item.id===self?.id}`} event={event} personId={item.id} result={result} isSelf={item.id===self?.id} onOpenExpense={onOpenExpense}/>
    </View>:<View style={s.card}>
      <Text style={s.label}>{name(item.from)} → {name(item.to)}</Text><AmountText value={item.amount} tone="neutral"/>
      <Text style={s.caption}>{item.kind==='interim'?'중간정산':item.kind==='final'?'최종 정산':'송금'} · {item.voided?'확인 취소':'확인됨'} · {displayDate(item.at,{time:true})}</Text>
      {editable&&!item.voided&&<Button variant="ghost" busy={pendingPayment?.paymentId===item.id} disabled={!!pendingPayment||finalizing} onPress={()=>onVoid(item.id)}>{pendingPayment?.paymentId===item.id?'입금 취소 저장 중…':'잘못 확인한 기록 취소'}</Button>}
    </View>}
    ListFooterComponent={<View style={s.footer}><Button variant="ghost" disabled={blocked||finalizing} onPress={onCopy}>{event.closed?'정산 결과 복사':'중간정산 내역 복사'}</Button><Text style={s.caption}>{event.closed?`입금 확인은 실제 송금이 끝난 뒤 기록해 주세요. 취소한 기록도 이력에 남아요. 최종 정산 이력 ${(event.revisions||[]).length}회.`:'입금 확인은 모임을 종료한 뒤 최종 정산에서 할 수 있어요.'}</Text>
      {editable&&result.transfers.length===0&&onFinalize&&<Button busy={finalizing} disabled={blocked||!!pendingPayment} onPress={onFinalize}>정산 완료</Button>}
    </View>}
  /></View>;
}
const s=StyleSheet.create({moneyColumns:{flexDirection:'row',gap:spacing.md},moneyColumn:{flex:1,minWidth:0,gap:spacing.xs},money:{fontSize:20,lineHeight:28,maxWidth:'100%'},viewport:{flex:1},notice:{width:'100%',maxWidth:layout.content,alignSelf:'center',paddingHorizontal:spacing.xl,paddingTop:spacing.md},content:{padding:spacing.xl,paddingBottom:spacing.xxl,maxWidth:layout.content,width:'100%',alignSelf:'center'},hero:{padding:spacing.xl,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,backgroundColor:colors.surface,gap:spacing.sm},caption:{...textStyles.secondary},title:{...textStyles.title},section:{...textStyles.label,marginTop:spacing.xl,marginBottom:spacing.md},card:{padding:spacing.lg,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,marginBottom:spacing.md,gap:spacing.md},row:{flexDirection:'row',alignItems:'center',gap:spacing.md,flexWrap:'wrap'},grow:{flex:1,minWidth:0,gap:spacing.xs},label:{...textStyles.label},positive:{...textStyles.label,color:colors.positive},negative:{...textStyles.label,color:colors.negative},footer:{marginTop:spacing.xl,gap:spacing.md}});
