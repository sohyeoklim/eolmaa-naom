import React from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AmountText, AvatarStack, Button, EmptyState, formatAmount } from './ui';
import { colors, layout, radius, spacing, textStyles, typography } from '../theme/tokens';
const {settle}=require('../settlement');
const {canEditGroup}=require('../shared-groups');

export default function GroupsList({events,onOpen,onNew,onFinalize,newDisabled,header}:any) {
  const active=events.filter((event:any)=>!event.closed);
  const sections=[{title:'진행 중인 모임',data:active},{title:'지난 모임',data:events.filter((event:any)=>event.closed)}].filter(section=>section.data.length);
  const balances = new Map<string, number>(events.map((event:any)=>[event.id, settle(event.people,event.expenses,event.payments).transfers.reduce((sum:number,transfer:any)=>sum+transfer.amount,0)]));
  const pending = [...balances.values()].reduce((sum, amount) => sum + amount, 0);
  return <SectionList sections={sections} keyExtractor={(event)=>event.id} stickySectionHeadersEnabled={false} contentContainerStyle={s.content}
    ListHeaderComponent={<View style={s.intro}>{header}<View style={s.overview}><View style={s.overviewIcon}><Ionicons name="wallet-outline" size={layout.iconLarge} color={colors.positive}/></View><View style={s.grow}><Text style={s.caption}>모든 모임의 남은 정산</Text><AmountText value={pending} tone="neutral" large/><Text style={s.caption}>진행 중 {active.length}개 · 전체 {events.length}개</Text></View></View><Button variant="ghost" onPress={onNew} disabled={newDisabled} icon={<Ionicons name="add-outline" size={layout.icon} color={colors.positive}/>}>새 모임 만들기</Button></View>}
    renderSectionHeader={({section})=><Text accessibilityRole="header" style={s.section}>{section.title}</Text>}
    renderItem={({item:event})=>{
      const spent=event.expenses.reduce((sum:number,expense:any)=>sum+expense.amount,0);
      const left=balances.get(event.id);
      const canFinalize = event.closed && !event.settlementFinalized && canEditGroup(event) && left === 0;
      return <View style={s.card}><Pressable accessibilityRole="button" accessibilityLabel={`${event.name}, 모임 상세`} onPress={()=>onOpen(event.id)} style={({pressed})=>[s.cardBody,pressed&&s.pressed]}>
        <View style={s.top}><View style={s.groupIcon}><Ionicons name={event.type==='여행'?'airplane-outline':'people-outline'} size={layout.iconLarge} color={colors.positive}/></View><View style={s.grow}><Text numberOfLines={1} style={s.name}>{event.name}</Text><Text style={s.caption}>{event.start.replaceAll('-','.')} · {event.type}{event.sharing?` · ${event.readOnly?'멤버 · 조회 전용':'총무 · 공유 중'}`:''}</Text></View><Ionicons name="chevron-forward-outline" size={layout.iconSmall} color={colors.textSecondary}/></View>
        <View style={[s.bottom,event.people.length>4&&{flexDirection:'column',alignItems:'stretch'}]}><AvatarStack people={event.people}/><View style={s.right}><Text style={s.caption}>{event.settlementFinalized?'정산 완료':left?`남은 정산 ${formatAmount(left)}`:event.closed?'남은 송금 없음':'아직 남은 정산이 없어요'}</Text><Text style={s.total}>총 지출 {formatAmount(spent)}</Text></View></View>
      </Pressable>{canFinalize&&<View style={s.cardAction}><Button variant="ghost" accessibilityLabel={`${event.name} 정산 완료`} onPress={()=>onFinalize(event)}>정산 완료</Button></View>}</View>;
    }}
    ListEmptyComponent={<EmptyState title="첫 모임을 만들어 보세요" message="여행부터 저녁 모임까지, 함께 쓴 돈을 한곳에 기록해요." action="새 모임 만들기" onAction={onNew}/>}
  />;
}
const s=StyleSheet.create({content:{padding:spacing.xl,paddingBottom:layout.pageBottom,maxWidth:layout.content,width:'100%',alignSelf:'center'},intro:{gap:spacing.sm,marginBottom:spacing.lg},overview:{flexDirection:'row',gap:spacing.lg,alignItems:'center',padding:spacing.xl,backgroundColor:colors.surface,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card},overviewIcon:{width:layout.avatarLarge,height:layout.avatarLarge,borderRadius:radius.full,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},grow:{flex:1,minWidth:0,gap:spacing.xs},caption:{...textStyles.secondary},section:{...textStyles.label,marginTop:spacing.lg,marginBottom:spacing.md},card:{borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,marginBottom:spacing.md,backgroundColor:colors.background,overflow:'hidden'},cardBody:{padding:spacing.lg,gap:spacing.lg},cardAction:{borderTopWidth:layout.border,borderColor:colors.border,paddingHorizontal:spacing.lg},pressed:{backgroundColor:colors.surface},top:{flexDirection:'row',alignItems:'center',gap:spacing.md},groupIcon:{width:layout.avatarLarge,height:layout.avatarLarge,borderRadius:radius.card,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},name:{...textStyles.label,fontSize:typography.size.subtitle},bottom:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,borderTopWidth:layout.border,borderColor:colors.border,paddingTop:spacing.md},right:{alignItems:'flex-end',gap:spacing.xs},total:{...textStyles.label,fontVariant:typography.tabular}});
