import React,{type ReactNode} from 'react';
import {FlatList,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {IntegratedEntry} from '../types/integrated-ledger';
import IntegratedEntryRow from './IntegratedEntryRow';
import {AmountText,Button,EmptyState} from '../../../shared/components/ui';
import {colors,layout,radius,spacing,textStyles} from '../../../shared/theme/tokens';
const {formatWonAmount:won}=require('../../../shared/utils/won');

type Props={date:string;entries:IntegratedEntry[]|null;filtered:boolean;feedback:ReactNode;refreshing:boolean;onRefresh:()=>void;onOpen:(entry:IntegratedEntry)=>void;onNew:()=>void};

export default function LedgerDayHistory({date,entries,filtered,feedback,refreshing,onRefresh,onOpen,onNew}:Props) {
  const totals=(entries||[]).reduce((sum,entry)=>({...sum,[entry.kind]:sum[entry.kind]+BigInt(entry.amount)}),{expense:0n,income:0n});
  return <SafeAreaView style={s.safe} edges={['bottom','left','right']}>
    <FlatList data={entries||[]} keyExtractor={entry=>entry.key} refreshing={refreshing} onRefresh={onRefresh} contentContainerStyle={s.content}
      ListHeaderComponent={<View style={s.header}>
        <Text accessibilityRole="header" style={textStyles.title}>{date.replace('-','년 ').replace('-','월 ')}일</Text>
        {feedback}
        {entries&&<>
          <View style={s.summary} accessibilityLiveRegion="polite">
            <Text style={textStyles.secondary}>지출 합계</Text><AmountText value={0} formattedValue={won(totals.expense)} tone="neutral" large/>
            <View style={s.row}><Text style={textStyles.secondary}>수입 합계</Text><AmountText value={0} formattedValue={won(totals.income)} tone="positive"/></View>
          </View>
          {filtered&&<Text style={textStyles.secondary}>달력에서 선택한 필터가 적용된 내역이에요.</Text>}
          <Button onPress={onNew}>이 날짜에 수입·지출 기록하기</Button>
          <Text accessibilityRole="header" style={textStyles.label}>내역 {entries.length}건</Text>
        </>}
      </View>}
      ListEmptyComponent={entries?<EmptyState title="이날의 기록이 없어요" message={filtered?'선택한 필터에 맞는 기록이 없어요. 달력에서 필터를 변경할 수 있어요.':'이 날짜에 수입이나 지출을 기록해 보세요.'}/>:undefined}
      renderItem={({item})=><IntegratedEntryRow entry={item} onPress={()=>onOpen(item)}/>}/>
  </SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.background},content:{width:'100%',maxWidth:layout.content,alignSelf:'center',padding:spacing.xl,paddingBottom:spacing.xxl},header:{gap:spacing.lg,marginBottom:spacing.md},summary:{gap:spacing.md,padding:spacing.lg,borderRadius:radius.card,backgroundColor:colors.primarySoft},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.md,flexWrap:'wrap'}});
