import React from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { AmountText, Avatar, Button } from '../../../shared/components/ui';
import { PersonBreakdown } from './PersonBreakdown';
import { Banner } from '../../../shared/components/feedback';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';
const {transferAmounts}=require('../utils/settlement');
const {canEditGroup}=require('../../group/utils/shared-groups');

export default function SettlementView({event,result,onRecord,onVoid,onShare,onCopy,onRequest,requesting,pendingPayment,paymentError,onRetryPayment,blocked=false}:any) {
  const owner=canEditGroup(event);
  const editable=owner&&!event.settlementFinalized;
  const name=(id:string)=>event.people.find((person:any)=>person.id===id)?.name||'알 수 없음';
  const interim=event.payments.filter((payment:any)=>payment.kind==='interim');
  const other=event.payments.filter((payment:any)=>payment.kind!=='interim');
  const movements=Object.fromEntries(event.people.map((person:any)=>[person.id,transferAmounts(result.transfers,person.id)]));
  const isSavingTransfer=(item:any)=>pendingPayment?.transfer?.from===item.from&&pendingPayment.transfer.to===item.to;
  const sections=[
    {title:'남은 송금',kind:'transfer',data:result.transfers},
    {title:'멤버별 정산',kind:'person',data:event.people},
    {title:'중간정산 내역',kind:'interim',data:[...interim].reverse()},
    ...(other.length?[{title:'그 외 확인된 송금',kind:'payment',data:[...other].reverse()}]:[]),
  ];
  return <View style={s.viewport}>
    {paymentError&&<View style={s.notice}><Banner message={paymentError.conflict?'송금 내역이 바뀌었어요. 최신 금액과 입금 기록을 확인해 주세요.':'입금 기록을 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'}
      onRetry={onRetryPayment} actionLabel={paymentError.conflict?'최신 내역 불러오기':'다시 시도'}/></View>}
    <SectionList sections={sections} stickySectionHeadersEnabled={false} contentContainerStyle={s.content} keyExtractor={(item,index)=>item.id||`${item.from}-${item.to}-${index}`}
    ListHeaderComponent={<View style={s.hero}>
      <Text style={s.caption}>{event.name} · {event.closed?'최종 정산 결과':'중간정산'}</Text>
      <Text style={s.title}>{event.settlementFinalized?'정산 완료':result.transfers.length?`남은 송금 ${result.transfers.length}건`:'현재 남은 송금이 없어요'}</Text>
      <AmountText value={result.transfers.reduce((sum:number,transfer:any)=>sum+transfer.amount,0)} tone="neutral" large/>
      {!event.closed&&<Text style={s.caption}>지금까지 기록한 지출 기준이에요. 중간정산 후에도 모임과 지출 입력을 계속할 수 있어요.</Text>}
      {event.settlementFinalized&&<Text style={s.caption}>정산이 확정되어 지출과 입금 기록이 잠겼어요.</Text>}
      {!owner&&!event.settlementFinalized&&<Text style={s.caption}>멤버는 조회만 가능해요. 입금 확인과 취소는 총무가 기록해요.</Text>}
      {onRequest&&<Button variant="ghost" busy={requesting} disabled={!!pendingPayment} onPress={onRequest}>중간정산 요청</Button>}
      {owner&&!event.closed&&event.interimSettlementRequested&&<Text style={s.caption}>중간정산을 요청했어요. 지출을 수정해 보낼 금액이 바뀌면 해당 멤버에게 알려요.</Text>}
    </View>}
    renderSectionHeader={({section})=><View><Text style={s.section}>{section.title}</Text>{section.kind==='interim'&&!section.data.length&&<Text style={s.caption}>아직 확인한 중간정산 내역이 없어요. 실제 송금 후 입금을 확인하면 기록이 남아요.</Text>}</View>}
    renderItem={({item,section})=>section.kind==='transfer'?<View style={s.card}>
      <View style={s.row}><View style={s.grow}><Text style={s.negative}>{name(item.from)} →</Text><Text style={s.positive}>{name(item.to)}</Text></View><AmountText value={-item.amount}/></View>
      {editable&&<Button variant="ghost" busy={isSavingTransfer(item)} disabled={!!pendingPayment||requesting} onPress={()=>onRecord(item)}>{isSavingTransfer(item)?'입금 확인 저장 중…':event.closed?'입금 확인':'중간정산 입금 확인'}</Button>}
    </View>:section.kind==='person'?<View style={s.card}>
      <View style={s.row}><Avatar name={item.name}/><View style={s.grow}><Text style={s.label}>{item.name}</Text><Text style={s.caption}>{movements[item.id].receivable||movements[item.id].payable?'순잔액':'정산 완료'}</Text></View><AmountText value={result.totals[item.id].balance}/></View>
      <View style={s.row}><Text style={s.caption}>줄 돈</Text><AmountText value={-movements[item.id].payable} tone="negative"/><Text style={s.caption}>받을 돈</Text><AmountText value={movements[item.id].receivable} tone="positive"/></View>
      <View style={s.row}><Text style={s.caption}>결제</Text><AmountText value={result.totals[item.id].paid} tone="neutral"/><Text style={s.caption}>부담</Text><AmountText value={result.totals[item.id].owed} tone="neutral"/></View>
      <PersonBreakdown event={event} personId={item.id}/>
    </View>:<View style={s.card}>
      <Text style={s.label}>{name(item.from)} → {name(item.to)}</Text><AmountText value={item.amount} tone="neutral"/>
      <Text style={s.caption}>{item.kind==='interim'?'중간정산':item.kind==='final'?'최종 정산':'송금'} · {item.voided?'확인 취소':'확인됨'} · {new Date(item.at).toLocaleString('ko-KR')}</Text>
      {editable&&!item.voided&&<Button variant="ghost" busy={pendingPayment?.paymentId===item.id} disabled={!!pendingPayment||requesting} onPress={()=>onVoid(item.id)}>{pendingPayment?.paymentId===item.id?'입금 취소 저장 중…':'잘못 확인한 기록 취소'}</Button>}
    </View>}
    ListFooterComponent={<View style={s.footer}><Button disabled={blocked} onPress={onShare}>공유하기</Button><Button variant="ghost" disabled={blocked} onPress={onCopy}>{event.closed?'정산 결과 복사':'중간정산 내역 복사'}</Button><Text style={s.caption}>입금 확인은 실제 송금이 끝난 뒤 기록해 주세요. 취소한 기록도 이력에 남아요. 최종 정산 이력 {(event.revisions||[]).length}회.</Text></View>}
  /></View>;
}
const s=StyleSheet.create({viewport:{flex:1},notice:{width:'100%',maxWidth:layout.content,alignSelf:'center',paddingHorizontal:spacing.xl,paddingTop:spacing.md},content:{padding:spacing.xl,paddingBottom:spacing.xxl,maxWidth:layout.content,width:'100%',alignSelf:'center'},hero:{padding:spacing.xl,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,backgroundColor:colors.surface,gap:spacing.sm},caption:{...textStyles.secondary},title:{...textStyles.title},section:{...textStyles.label,marginTop:spacing.xl,marginBottom:spacing.md},card:{padding:spacing.lg,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,marginBottom:spacing.md,gap:spacing.md},row:{flexDirection:'row',alignItems:'center',gap:spacing.md},grow:{flex:1,gap:spacing.xs},label:{...textStyles.label},positive:{...textStyles.label,color:colors.positive},negative:{...textStyles.label,color:colors.negative},footer:{marginTop:spacing.xl,gap:spacing.md}});
