import React from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AmountText, AvatarStack, Button, EmptyState, formatAmount } from '../../../shared/components/ui';
import { colors, layout, radius, spacing, textStyles, typography } from '../../../shared/theme/tokens';
import useListRefresh from '../../../shared/hooks/useListRefresh';
import BalanceSummaryCard from '../../settlement/components/BalanceSummaryCard';
const {personalSettlementSummary}=require('../../settlement/utils/personal-settlement');
const {formatWonAmount:won}=require('../../../shared/utils/won');
const {canDeleteEmptyGroup}=require('../utils/group-actions');
const {travelLabel}=require('../utils/travel-settings');
const {groupStatus}=require('../utils/group-status');
const {displayDate}=require('../../../shared/utils/display-date');

export default function GroupsList({events,userId,onReviewMembers,onOpen,onSettle,onNew,onDeleteGroup,onPastGroups,header,refreshing=false,onRefresh,refreshEnabled=true,deleteDisabled=false}:any) {
  const active=events.filter((event:any)=>groupStatus(event)==='active');
  const settling=events.filter((event:any)=>groupStatus(event)==='settling');
  const sections=[{title:'진행 중인 모임',data:active},{title:'정산 진행 중',data:settling}].filter(section=>section.data.length);
  const {listRef,refreshControl,indicator}=useListRefresh({refreshing,onRefresh,enabled:refreshEnabled});
  const summary=personalSettlementSummary([...active,...settling],userId);
  return <SectionList ref={listRef} refreshControl={refreshControl} alwaysBounceVertical sections={sections} keyExtractor={(event)=>event.id} stickySectionHeadersEnabled={false} contentContainerStyle={[s.content,{flexGrow:1}]}
    ListHeaderComponent={<View style={s.intro}>{indicator}{header}<BalanceSummaryCard receivable={summary.receivable} payable={summary.payable} caption="내 기준 · 남은 정산"/><Text style={s.caption}>진행 중 {active.length}개 · 정산 진행 중 {settling.length}개</Text>
      {!!summary.missingGroups.length&&<Text style={s.caption}>내 멤버가 연결되지 않은 모임 {summary.missingGroups.length}개는 합계에서 제외했어요.</Text>}
      {!!summary.issues.length&&<Text style={s.caption}>확인이 필요한 모임 기록은 합계에서 제외했어요.</Text>}
      {!!(summary.missingGroups.length||summary.issues.length)&&onReviewMembers&&<Button variant="ghost" onPress={onReviewMembers}>내 멤버·모임 기록 확인</Button>}
    </View>}
    renderSectionHeader={({section})=><Text accessibilityRole="header" style={s.section}>{section.title}</Text>}
    renderItem={({item:event})=>{
      const spent=event.expenses.reduce((sum:number,expense:any)=>sum+expense.amount,0);
      const mine=summary.amounts.get(event.id);
      const settlementLabel=groupStatus(event)==='active'?'중간정산':'정산 내역';
      return <View style={s.card}><Pressable accessibilityRole="button" accessibilityLabel={`${event.name}, 모임 상세`} onPress={()=>onOpen(event.id)} style={({pressed})=>[s.cardBody,pressed&&s.pressed]}>
        <View style={s.top}><View style={s.groupIcon}><Ionicons name={event.type==='여행'?'airplane-outline':'people-outline'} size={layout.icon} color={colors.positive}/></View><View style={s.grow}><Text numberOfLines={1} style={s.name}>{event.name}</Text><Text style={s.caption}>{displayDate(event.start,{short:true})} · {travelLabel(event)}{event.sharing?` · ${event.readOnly?'멤버 · 조회 전용':'총무 · 공유 중'}`:''}</Text></View><Ionicons name="chevron-forward-outline" size={layout.iconSmall} color={colors.textSecondary}/></View>
        <View style={s.bottom}><View accessible accessibilityLabel={`멤버 ${event.people.length}명: ${event.people.map((person:any)=>person.name).join(', ')}`} style={s.members}><AvatarStack people={event.people} maxVisible={2}/><Text style={s.caption}>{event.people.length}명</Text></View><View style={s.right}>
          {!mine?.valid?<Text style={s.caption}>{mine?.reason==='invalid'?'기록 확인 필요':'내 멤버 연결 필요'}</Text>:<>
            {mine.receivable>0n&&<Text style={s.caption}>내가 받을 돈 {won(mine.receivable)}</Text>}
            {mine.payable>0n&&<Text style={s.caption}>내가 보낼 돈 {won(mine.payable)}</Text>}
            {!mine.receivable&&!mine.payable&&<Text style={s.caption}>내 남은 정산금 없음</Text>}
          </>}
          <Text style={s.total}>총 지출 {formatAmount(spent)}</Text></View></View>
      </Pressable><View style={s.settleAction}><Button style={s.actionButton} accessibilityLabel={`${event.name} ${settlementLabel}`} onPress={()=>onSettle(event.id)} icon={<Ionicons name="wallet-outline" size={layout.icon} color={colors.onPrimary}/>}>{settlementLabel}</Button></View>{canDeleteEmptyGroup(event)&&<View style={s.cardAction}><Button style={s.actionButton} variant="ghost" disabled={deleteDisabled} accessibilityLabel={`${event.name} 모임 삭제`} onPress={()=>onDeleteGroup(event)}>모임 삭제</Button></View>}</View>;
    }}
    ListEmptyComponent={<EmptyState title={events.length?'진행 중이거나 정산할 모임이 없어요':'첫 모임을 만들어 보세요'} message={events.length?'정산 완료된 기록은 아래 지난 모임도 보기에서 확인해요.':'여행부터 저녁 모임까지, 함께 쓴 돈을 한곳에 기록해요.'} action="새 모임 만들기" onAction={onNew}/>}
    ListFooterComponent={<View style={{marginTop:'auto',paddingTop:spacing.xl}}><Button variant="ghost" onPress={onPastGroups} icon={<Ionicons name="time-outline" size={layout.icon} color={colors.positive}/>}>지난 모임도 보기</Button></View>}
  />;
}
const s=StyleSheet.create({content:{padding:spacing.xl,paddingBottom:layout.pageBottom,maxWidth:layout.content,width:'100%',alignSelf:'center'},intro:{gap:spacing.sm,marginBottom:spacing.lg},overview:{flexDirection:'row',gap:spacing.lg,alignItems:'center',padding:spacing.xl,backgroundColor:colors.surface,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card},overviewIcon:{width:layout.avatarLarge,height:layout.avatarLarge,borderRadius:radius.full,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},grow:{flex:1,minWidth:0,gap:spacing.xs},caption:{...textStyles.secondary},section:{...textStyles.label,marginTop:spacing.lg,marginBottom:spacing.md},card:{borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,marginBottom:spacing.md,backgroundColor:colors.background,overflow:'hidden'},cardBody:{padding:spacing.md,gap:spacing.sm},settleAction:{paddingHorizontal:spacing.md,paddingBottom:spacing.md},actionButton:{minHeight:layout.touch,paddingVertical:spacing.sm},cardAction:{borderTopWidth:layout.border,borderColor:colors.border,paddingHorizontal:spacing.md},pressed:{backgroundColor:colors.surface},top:{flexDirection:'row',alignItems:'center',gap:spacing.md},groupIcon:{width:layout.avatar,height:layout.avatar,borderRadius:radius.card,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},name:{...textStyles.label,fontSize:typography.size.body},bottom:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,borderTopWidth:layout.border,borderColor:colors.border,paddingTop:spacing.sm},members:{flexDirection:'row',alignItems:'center',gap:spacing.xs,flexShrink:0},right:{flex:1,minWidth:0,alignItems:'flex-end',gap:spacing.xs},total:{...textStyles.label,fontVariant:typography.tabular}});
