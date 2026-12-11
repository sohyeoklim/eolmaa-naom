import React, { useState } from 'react';
import { FlatList, SectionList, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Avatar, EmptyState } from '../../../shared/components/ui';
import { default as BalanceSummaryCard } from '../../settlement/components/BalanceSummaryCard';
import { default as ExpenseRow } from '../../expense/components/ExpenseRow';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';
const {spendingMemberId}=require('../../spending/utils/spending');
const {friendBalance}=require('../utils/member-friends');

export default function FriendDetail({friend,memberships,userId}:any) {
  const [choosing,setChoosing]=useState(false);
  const router=useRouter();
  const events=memberships.map(({event}:any)=>event);
  const {receivable,payable,missingGroups,issues}=friendBalance(memberships,userId);
  const byMonth=memberships.reduce((months:any,{event,memberId}:any)=>{event.expenses.forEach((expense:any)=>{(months[expense.date.slice(0,7)]||=[]).push({id:`${event.id}:${expense.id}`,event,expense,memberId});});return months;},{});
  const sections=choosing?[{title:'중간정산 내역을 볼 모임을 선택하세요',data:events,kind:'group'}]:Object.keys(byMonth).sort().reverse().map(month=>({title:`${month.slice(0,4)}년 ${Number(month.slice(5))}월`,kind:'expense',data:byMonth[month].sort((a:any,b:any)=>b.expense.date.localeCompare(a.expense.date))}));
  return <SectionList sections={sections} keyExtractor={(item:any)=>item.id} stickySectionHeadersEnabled={false} contentContainerStyle={s.content}
    ListHeaderComponent={<View style={s.header}><View style={s.person}><Avatar name={friend.name} size={layout.avatarLarge}/><Text style={s.title}>{friend.name}</Text></View><BalanceSummaryCard balance={receivable-payable} receivable={receivable} payable={payable} caption={`나와 ${friend.name}님 사이의 남은 정산`} onSettle={()=>setChoosing(!choosing)}/>{!!missingGroups.length&&<Text style={s.caption}>내 멤버가 연결되지 않은 모임은 정산 합계에서 제외했어요.</Text>}{!!issues.length&&<Text style={s.caption}>확인이 필요한 기록은 정산 합계에서 제외했어요.</Text>}{!choosing&&<><Text style={s.label}>함께한 모임</Text><FlatList horizontal data={events} keyExtractor={item=>item.id} showsHorizontalScrollIndicator={false} contentContainerStyle={s.groups} renderItem={({item})=><Link href={{pathname:'/group/[id]',params:{id:item.id}}} style={s.groupLink}>{item.name} ›</Link>}/><Text style={s.label}>함께 쓴 지출</Text></>}</View>}
    renderSectionHeader={({section})=><Text style={s.month}>{section.title}</Text>}
    renderItem={({item,section}:any)=>section.kind==='group'?<View style={s.card}><Link href={{pathname:'/settle/[id]',params:{id:item.id}}} style={s.name}>{item.name} ›</Link><Text style={s.caption}>{item.start} · {item.closed?'종료된 모임':'진행 중'}</Text></View>:<ExpenseRow expense={item.expense} event={item.event} personId={spendingMemberId(item.event,userId)} onPress={()=>router.push({pathname:'/group/[id]',params:{id:item.event.id}})}/>}
    ListEmptyComponent={<EmptyState title="아직 지출 기록이 없어요" message="함께한 모임의 지출이 기록되면 여기에 표시돼요."/>}
    ListFooterComponent={<Link href="/friends" style={s.link}>친구 목록으로</Link>}
  />;
}
const s=StyleSheet.create({content:{padding:spacing.xl,paddingBottom:spacing.xxl,maxWidth:layout.content,width:'100%',alignSelf:'center'},header:{gap:spacing.xl,marginBottom:spacing.lg},person:{flexDirection:'row',alignItems:'center',gap:spacing.lg},title:{...textStyles.title},label:{...textStyles.label},card:{padding:spacing.lg,gap:spacing.sm,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,marginBottom:spacing.md},name:{...textStyles.label},caption:{...textStyles.secondary},link:{...textStyles.label,color:colors.positive,paddingVertical:spacing.lg},groups:{gap:spacing.sm},groupLink:{...textStyles.label,color:colors.positive,backgroundColor:colors.primarySoft,padding:spacing.md,borderRadius:radius.button,overflow:'hidden'},month:{...textStyles.secondary,paddingVertical:spacing.md}});
