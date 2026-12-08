import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AmountText, Button, EmptyState } from '../../../shared/components/ui';
import Sheet from '../../../shared/components/ui/Sheet';
import { CalendarField } from '../../../shared/components/CalendarField';
import {MonthlySpendingChart,CategorySpendingChart} from './SpendingCharts';
import {useSpendingListPosition} from '../hooks/useSpendingListPosition';
import {Banner,Loading} from '../../../shared/components/feedback';
import { colors, layout, radius, spacing, textStyles, typography } from '../../../shared/theme/tokens';
const { formatWonAmount:won } = require('../../../shared/utils/won');

type DetailGroup = ReturnType<typeof import('../utils/integrated-spending').integratedClosedSpendingGroups>[number];
type DetailRecord = {key:string;source?:string;id?:string;date:string;name:string;eventName:string;eventId:string;expenseId:string;amount:number;paid:number;total:number;categoryLabel:string;icon:string};
type DetailRow = { type: 'group'; group: DetailGroup } | { type: 'expense'; record: DetailRecord };
type IconName = React.ComponentProps<typeof Ionicons>['name'];

function Chip({ children, selected, onPress, label,radio=false }: any) {
  return <Pressable accessibilityRole={radio?'radio':'button'} accessibilityLabel={label} accessibilityState={radio?{checked:selected}:{selected}} onPress={onPress} style={({ pressed }) => [s.chip, selected && s.chipOn, pressed && s.pressed]}><Text style={[s.label, selected && s.selectedText]}>{children}</Text></Pressable>;
}

function Breakdown({ title, data, description, category = false }: any) {
  const maximum = data.reduce((max:bigint,item:any)=>BigInt(item.amount)>max?BigInt(item.amount):max,1n);
  return <View style={[s.section,s.statCard]}>
    <Text accessibilityRole="header" style={s.heading}>{title}</Text>
    {description&&<Text style={s.caption}>{description}</Text>}
    {!data.length ? <Text style={s.caption}>선택한 기간에 소비 내역이 없어요.</Text> : data.map((item: any) => <View key={item.id} accessible accessibilityLabel={`${item.label}, ${won(item.amount)}${category?`, ${item.percentage.toFixed(1)}%`:''}`} style={s.breakdown}>
      <View style={s.row}><Text style={[s.label, s.grow]}>{item.label}</Text><Text style={s.numeric}>{won(item.amount)}{category ? ` · ${item.percentage.toFixed(1)}%` : ''}</Text></View>
      <View style={s.track}><View style={[s.bar, { width: `${Number(BigInt(item.amount)*10000n/maximum)/100}%` }]}/></View>
    </View>)}
  </View>;
}

export default function SpendingView({ result, source, groups, mappingGroups, getMemberId, onMapMember, period, onPeriod, custom, onCustom, today, filters, onFilters, onOpenGroup, onOpenExpense, userName,categories,loading,onReload }: any) {
  const [picker, setPicker] = useState('');
  const [filtering, setFiltering] = useState(false);
  const [showComposition, setShowComposition] = useState(false);
  const [mappingGroupId, setMappingGroupId] = useState('');
  const [mappingMemberId, setMappingMemberId] = useState('');
  const [mappingBusy, setMappingBusy] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set());
  const [personalLimit,setPersonalLimit]=useState(10);
  useEffect(()=>{setPersonalLimit(10);setExpandedGroups(new Set());},[period,custom.start,custom.end,filters.source,filters.eventId,filters.categoryId]);
  const { summary, range, previous, trend, error, groupBreakdowns } = result;
  const positionKey=JSON.stringify([period,custom.start,custom.end,today,filters.source,filters.eventId,filters.categoryId]);
  const position=useSpendingListPosition(positionKey,!!summary&&!loading);
  const detailGroups: DetailGroup[] = result.detailGroups || [];
  const detailCount = detailGroups.reduce((count, group) => count + group.records.length, 0);
  const personalRecords:DetailRecord[]=summary?.records.filter((record:DetailRecord)=>record.source==='personal')||[];
  const detailRows:DetailRow[] = [...personalRecords.slice(0,personalLimit).map(record=>({type:'expense' as const,record})),...detailGroups.flatMap<DetailRow>(group => {
    const rows: DetailRow[] = [{ type: 'group', group }];
    if (expandedGroups.has(group.id)) {
      for (const record of group.records) rows.push({ type: 'expense', record });
    }
    return rows;
  })];
  const toggleGroup = (id: string) => setExpandedGroups(current => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const selectedGroup = groups.find((group: any) => group.id === filters.eventId);
  const selectedCategory = categories.find((category: any) => category.id === filters.categoryId);
  const hasActiveFilters = Boolean(filters.source!=='all'||filters.eventId || filters.categoryId);
  const filterCount = Number(period!=='month') + Number(filters.source!=='all') + Number(!!filters.eventId) + Number(!!filters.categoryId);
  const mappingGroup = mappingGroups.find((group: any) => group.id === mappingGroupId);
  async function saveMapping() {
    if (mappingBusy) return;
    setMappingBusy(true);
    try { if (await onMapMember(mappingGroupId, mappingMemberId)) setPicker(''); }
    finally { setMappingBusy(false); }
  }
  const difference = previous ? summary.amount - previous.amount : 0n;
  const pickerTitle = picker === 'group' ? '모임 선택' : picker === 'category' ? '카테고리 선택' : picker === 'memberPeople' ? `${mappingGroup?.name || '모임'} · 나는 누구인가요?` : '모임별 내 멤버 설정';
  const pickerData = picker === 'group' ? [{ id: '', name: '전체 모임' }, ...groups] : picker === 'category' ? [{ id: '', name: '전체 카테고리' }, ...categories.map((category: any) => ({ id: category.id, name: category.label }))] : picker === 'memberPeople' ? mappingGroup?.people || [] : mappingGroups;
  const changeFilter = (key: string, value: string) => onFilters({ ...filters, [key]: value,...(key==='eventId'&&value?{source:'group'}:{}) });
  const header = <View style={s.header}>
    <View style={s.filterHeading}>
      <Text accessibilityRole="header" style={[s.heading,s.grow]}>소비내역</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`소비내역 필터 ${filtering?'접기':'펼치기'}`} accessibilityState={{expanded:filtering}} onPress={()=>setFiltering(value=>!value)} style={({pressed})=>[s.filterButton,pressed&&s.pressed]}>
        <Ionicons name="options-outline" size={layout.icon} color={colors.positive}/><Text style={s.selectedText}>필터{filterCount?` ${filterCount}`:''}</Text>
      </Pressable>
    </View>
    <Text style={s.caption}>개인 지출과 모임에서 내가 부담한 금액을 함께 확인하세요. 수입과 정산 송수금은 소비에 포함하지 않아요.</Text>
    {filtering && <View style={s.section}>
      <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="소비 출처">{[{id:'all',label:'전체'},{id:'personal',label:'개인'},{id:'group',label:'모임'}].map(option=><Chip key={option.id} radio label={`${option.label} 소비`} selected={filters.source===option.id} onPress={()=>onFilters({...filters,source:option.id,eventId:''})}>{option.label}</Chip>)}</View>
      <View style={s.wrap}>{[{ id: 'month', label: '이번 달' }, { id: 'lastMonth', label: '지난달' }, { id: 'year', label: '올해' }, { id: 'all', label: '전체' }, { id: 'custom', label: '직접 선택' }].map(option => <Chip key={option.id} selected={period === option.id} onPress={() => onPeriod(option.id)}>{option.label}</Chip>)}</View>
      {period === 'custom' && <View style={s.section}><CalendarField label="시작일" value={custom.start} minDate={undefined} maxDate={today} yearSelection onChange={(start: string) => onCustom({ ...custom, start })}/><CalendarField label="종료일" value={custom.end} minDate={custom.start} maxDate={today} yearSelection onChange={(end: string) => onCustom({ ...custom, end })}/></View>}
      <View style={s.wrap}>
        {filters.source!=='personal'&&<Chip selected={!!filters.eventId} onPress={() => setPicker('group')}>{selectedGroup?.name || (filters.eventId ? '선택한 모임' : '전체 모임')} ▾</Chip>}
        <Chip selected={!!filters.categoryId} onPress={() => setPicker('category')}>{selectedCategory?.label || '전체 카테고리'} ▾</Chip>
        {hasActiveFilters && <Button variant="ghost" onPress={() => onFilters({ source:'all',eventId: '', categoryId: '' })}>필터 해제</Button>}
      </View>
    </View>}
    {source.missingGroups.length > 0 && <View style={s.notice}>
      <Text style={s.label}>내 멤버 확인이 필요한 모임 {source.missingGroups.length}개</Text>
      <Text style={s.caption}>본인이 누구인지 확인되지 않은 모임은 소비 통계에서 제외했어요.</Text>
      {mappingGroups.length > 0 && <Button variant="ghost" onPress={() => setPicker('memberGroups')}>내 멤버 선택하고 통계에 포함</Button>}
      {source.missingGroups.filter((group: any) => !mappingGroups.some((item: any) => item.id === group.id)).map((group: any) => <Button key={group.id} variant="ghost" onPress={() => onOpenGroup(group.id)}>{group.name} · 회원 연결 확인</Button>)}
    </View>}
    {source.issues.length > 0 && <View accessibilityRole="alert" style={s.notice}><Text style={s.error}>날짜나 부담액 확인이 필요한 지출 {source.issues.length}건은 집계에서 제외했어요.</Text>{[...new Map(source.issues.map((issue: any) => [issue.eventId, issue])).values()].map((issue: any) => <Button key={issue.eventId} variant="ghost" onPress={() => onOpenGroup(issue.eventId)}>{issue.eventName} 내역 확인</Button>)}</View>}
    <Banner message={error} onRetry={onReload}/>
    {loading&&!error&&!summary&&<Loading label="소비 내역을 불러오고 있어요"/>}
    {summary && <>
      <View style={s.total} accessibilityLiveRegion="polite">
        <View style={s.totalMain}>
          <Text accessibilityRole="header" style={s.label}>{filters.source==='personal'?'개인 소비 금액':filters.source==='group'?'모임의 내 소비 금액':'전체 소비 금액'}</Text>
          <Text style={s.caption}>{range.start ? `${range.start} ~ ${range.end}` : `기록 시작 ~ ${range.end}`}</Text>
          <AmountText value={0} formattedValue={won(summary.amount)} tone="neutral" large/>
        </View>
        {previous && <View style={s.summaryPanel}>
          <Text style={s.caption}>{range.comparison.label} 대비</Text>
          <View style={s.comparisonValue}>
            <Ionicons name={difference>0n?'trending-up-outline':difference<0n?'trending-down-outline':'remove-outline'} size={layout.icon} color={difference>0n?colors.negative:difference<0n?colors.positive:colors.textSecondary}/>
            <Text style={[s.comparisonAmount,{color:difference>0n?colors.negative:difference<0n?colors.positive:colors.textPrimary}]}>{difference===0n?'변동 없음':`${won(difference<0n?-difference:difference)} ${difference>0n?'증가':'감소'}`}</Text>
          </View>
          <View style={s.comparisonPrevious}>
            <Text style={s.caption}>{range.comparison.start} ~ {range.comparison.end}</Text>
            <AmountText value={0} formattedValue={won(previous.amount)} tone="neutral"/>
          </View>
        </View>}
        <View style={s.summaryMetrics}>
          <View style={[s.summaryPanel,s.summaryMetric]}>
            <Text style={s.caption}>내가 결제한 금액</Text>
            <AmountText value={0} formattedValue={won(summary.paid)} tone="neutral"/>
          </View>
          <View style={[s.summaryPanel,s.summaryMetric]}>
            <Text style={s.caption}>관련 지출</Text>
            <Text style={s.metricValue}>{summary.count}건</Text>
            {filters.source!=='personal'&&<Text style={s.caption}>모임 {summary.groupCount}개 포함</Text>}
          </View>
        </View>
        {filters.source==='all'&&<View style={s.summaryComposition}>
          <Pressable accessibilityRole="button" accessibilityLabel={`금액 구성 ${showComposition?'접기':'보기'}`} accessibilityState={{expanded:showComposition}} onPress={()=>setShowComposition(value=>!value)} style={({pressed})=>[s.compositionToggle,pressed&&s.pressed]}>
            <Text style={s.label}>금액 구성 {showComposition?'접기':'보기'}</Text>
            <Ionicons name={showComposition?'chevron-up-outline':'chevron-down-outline'} size={layout.iconSmall} color={colors.textSecondary}/>
          </Pressable>
          {showComposition&&<View style={s.summaryPanel}>
            <View style={s.row}><Text style={s.caption}>개인 소비</Text><AmountText value={0} formattedValue={won(summary.personalExpense)} tone="neutral"/></View>
            <View style={s.row}><Text style={s.caption}>모임 내 부담</Text><AmountText value={0} formattedValue={won(summary.groupExpense)} tone="neutral"/></View>
          </View>}
        </View>}
      </View>
      <MonthlySpendingChart data={trend}/>
      <CategorySpendingChart data={summary.categories}/>
      {filters.source!=='personal'&&<><Breakdown title={`${userName} 님의 모임별 사용금액`} data={groupBreakdowns.personal} description="선택한 기간·카테고리에서 내가 부담한 금액이에요."/>
      <Breakdown title="모임별 총지출" data={groupBreakdowns.total} description="선택한 기간·카테고리의 모든 멤버 지출을 합산해요. 내가 부담하지 않은 지출도 포함돼요."/></>}
      <View style={s.detailHeading}>
        <View style={s.row}><Text accessibilityRole="header" style={s.heading}>상세 소비 내역</Text><Text style={s.caption}>{filters.source==='personal'?`개인 ${personalRecords.length}건`:filters.source==='group'?`모임 ${detailGroups.length}개 · 지출 ${detailCount}건`:`개인 ${personalRecords.length}건 · 종료 모임 지출 ${detailCount}건`}</Text></View>
        <Text style={s.caption}>{filters.source==='personal'?'개인 지출을 최신순으로 보여요.':filters.source==='group'?'종료한 모임의 지출을 모임별로 보여요. 통계에는 진행 중인 모임도 포함돼요.':'개인 지출은 최신순으로, 모임 지출은 종료한 모임별로 보여요. 통계에는 진행 중인 모임도 포함돼요.'}</Text>
      </View>
    </>}
  </View>;
  return <>
    <FlatList ref={position.listRef} onScroll={position.onScroll} onScrollBeginDrag={position.onScrollBeginDrag} scrollEventThrottle={16} onLayout={position.onLayout} onContentSizeChange={position.onContentSizeChange} data={detailRows} keyExtractor={item => item.type === 'group' ? `group:${item.group.id}` : `expense:${item.record.key}`} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" ListHeaderComponent={header} refreshing={!!loading} onRefresh={onReload}
      ListEmptyComponent={summary&&!error ? <EmptyState title="표시할 상세 소비 내역이 없어요" message="선택한 기간과 필터에 해당하는 개인 지출과 종료 모임 지출이 여기에 표시돼요."/> : undefined}
      renderItem={({ item: row }) => {
        if (row.type === 'group') {
          const { group } = row;
          const expanded = expandedGroups.has(group.id);
          const action = expanded ? '접기' : '펼치기';
          return <View style={s.detailGroup}>
            <View style={[s.grow, s.detailHeading]}>
              <Text style={s.label}>{group.name}</Text>
              <Text style={s.caption}>{group.records.length}건 · 내 부담 {won(group.amount)}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`${group.name} 소비 내역 ${action}`} onPress={() => toggleGroup(group.id)} style={({ pressed }) => [s.detailToggle, pressed && s.pressed]}>
              <Text style={s.selectedText}>{action}</Text>
              <Ionicons name={expanded ? 'chevron-up-outline' : 'chevron-down-outline'} size={layout.iconSmall} color={colors.positive}/>
            </Pressable>
          </View>;
        }
        const item = row.record;
        if(item.source==='personal')return <Pressable accessibilityRole="button" accessibilityLabel={`${item.date}, ${item.name}, 개인 지출 ${won(item.amount)}, 상세 보기`} onPress={()=>onOpenExpense(item)} style={({pressed})=>[s.expense,pressed&&s.pressed]}>
          <View style={s.expenseTop}><View style={s.icon}><Ionicons name={item.icon as IconName} size={layout.icon} color={colors.positive}/></View><View style={s.grow}><Text style={s.label}>{item.name}</Text><Text style={s.caption}>개인 · {item.date} · {item.categoryLabel}</Text></View><AmountText value={item.amount} tone="neutral"/></View>
        </Pressable>;
        return <Pressable accessibilityRole="button" accessibilityLabel={`${item.date}, ${item.name}, ${item.eventName}, 내 부담 ${won(item.amount)}${item.paid ? `, 내 결제 ${won(item.paid)}` : ''}, 지출 상세 보기`} onPress={() => onOpenExpense(item)} style={({ pressed }) => [s.expense, pressed && s.pressed]}>
          <View style={s.expenseTop}><View style={s.icon}><Ionicons name={item.icon as IconName} size={layout.icon} color={colors.positive}/></View><View style={s.grow}><Text style={s.label}>{item.name}</Text><Text style={s.caption}>{item.date} · {item.categoryLabel}</Text></View><Ionicons name="chevron-forward-outline" size={layout.iconSmall} color={colors.textSecondary}/></View>
          <View style={s.row}><Text style={s.caption}>내 부담액</Text><AmountText value={item.amount} tone="neutral"/></View>
          <Text style={s.caption}>{item.paid ? `내가 ${won(item.paid)} 결제` : `전체 결제금액 ${won(item.total)}`}</Text>
        </Pressable>;
      }}
      ListFooterComponent={<View style={s.footer}>{personalRecords.length>personalLimit&&<Button variant="ghost" onPress={()=>setPersonalLimit(value=>value+10)}>개인 지출 더 보기 ({Math.min(personalLimit,personalRecords.length)}/{personalRecords.length})</Button>}{mappingGroups.length>0&&<Button variant="ghost" onPress={() => setPicker('memberGroups')}>모임별 내 멤버 설정</Button>}</View>}/>
    <Sheet visible={!!picker} title={pickerTitle} onClose={() => { if (!mappingBusy) setPicker(''); }}>
      {picker === 'memberGroups' && <Text style={s.caption}>예전 모임에서 본인이 누구인지 선택하세요. 부담액이나 기존 지출은 바뀌지 않아요.</Text>}
      <FlatList data={pickerData} keyExtractor={(item: any) => item.id} keyboardShouldPersistTaps="handled" style={s.pickerList} renderItem={({ item }: any) => {
        const selected = picker === 'group' ? filters.eventId === item.id : picker === 'category' ? filters.categoryId === item.id : picker === 'memberPeople' ? mappingMemberId === item.id : false;
        const currentMember = picker === 'memberGroups' ? item.people.find((person: any) => person.id === getMemberId(item)) : null;
        return <Pressable accessibilityRole={picker === 'memberGroups' ? 'button' : 'radio'} accessibilityState={{ checked: selected }} style={({ pressed }) => [s.pickerRow, pressed && s.pressed]} onPress={() => {
          if (picker === 'group' || picker === 'category') { changeFilter(picker === 'group' ? 'eventId' : 'categoryId', item.id); setPicker(''); }
          else if (picker === 'memberGroups') { setMappingGroupId(item.id); setMappingMemberId(getMemberId(item) || ''); setPicker('memberPeople'); }
          else setMappingMemberId(item.id);
        }}><View style={s.grow}><Text style={s.label}>{item.name}</Text>{picker === 'memberGroups' && <Text style={s.caption}>{currentMember ? `현재 내 멤버 · ${currentMember.name}` : '내 멤버를 선택해 주세요'}</Text>}</View><Text style={s.selectedText}>{selected ? '✓' : '›'}</Text></Pressable>;
      }}/>
      {picker === 'memberPeople' && <><Button busy={mappingBusy} disabled={!mappingGroup || !mappingMemberId} onPress={saveMapping}>이 멤버로 설정</Button><Button variant="ghost" disabled={mappingBusy} onPress={() => setPicker('memberGroups')}>모임 목록으로</Button></>}
    </Sheet>
  </>;
}

const s = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: layout.pageBottom, maxWidth: layout.content, width: '100%', alignSelf: 'center' },
  header: { gap: spacing.xl, marginBottom: spacing.md },
  filterHeading: { flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm },
  filterButton: { minHeight:layout.control,paddingHorizontal:spacing.lg,paddingVertical:spacing.md,borderRadius:radius.button,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:spacing.sm },
  section: { gap: spacing.md },
  statCard: { padding:spacing.lg,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,backgroundColor:colors.background },
  heading: { ...textStyles.label, fontSize: typography.size.subtitle, fontFamily: typography.semibold },
  label: { ...textStyles.label, flexShrink: 1 },
  caption: { ...textStyles.secondary },
  error: { ...textStyles.secondary, color: colors.error },
  numeric: { ...textStyles.label, fontVariant: typography.tabular, flexShrink: 1, textAlign: 'right' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, flexWrap: 'wrap' },
  grow: { flex: 1, minWidth: 0 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: layout.touch, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.button, borderWidth: layout.border, borderColor: colors.border, justifyContent: 'center', maxWidth: '100%' },
  chipOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  selectedText: { ...textStyles.label, color: colors.positive },
  total: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.primarySoft },
  totalMain: { gap:spacing.xs,paddingBottom:spacing.sm },
  summaryPanel: { gap:spacing.sm,padding:spacing.md,borderRadius:radius.button,backgroundColor:colors.background },
  comparisonValue: { flexDirection:'row',alignItems:'center',gap:spacing.sm },
  comparisonAmount: { ...textStyles.label,fontSize:typography.size.subtitle,fontVariant:typography.tabular,flexShrink:1 },
  comparisonPrevious: { flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:spacing.sm,borderTopWidth:layout.border,borderColor:colors.border,paddingTop:spacing.sm },
  summaryMetrics: { flexDirection:'row',flexWrap:'wrap',gap:spacing.sm },
  summaryMetric: { flexGrow:1,flexShrink:1,flexBasis:140,minWidth:0 },
  metricValue: { ...textStyles.label,fontVariant:typography.tabular },
  summaryComposition: { gap:spacing.xs,borderTopWidth:layout.border,borderColor:colors.border,paddingTop:spacing.xs },
  compositionToggle: { flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,minHeight:layout.touch,borderRadius:radius.button },
  notice: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.surface },
  breakdown: { gap: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  track: { height: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.full, overflow: 'hidden' },
  bar: { height: '100%', backgroundColor: colors.primary, borderRadius: radius.full },
  trendRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, minHeight: layout.touch },
  month: { ...textStyles.secondary, fontVariant: typography.tabular },
  detailHeading: { gap: spacing.xs },
  detailGroup: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radius.card, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, marginBottom: spacing.sm },
  detailToggle: { flexDirection: 'row', minHeight: layout.touch, alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radius.button },
  expense: { gap: spacing.sm, padding: spacing.md, marginLeft: spacing.md, marginBottom: spacing.sm, borderBottomWidth: layout.border, borderColor: colors.border },
  expenseTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: layout.avatar, height: layout.avatar, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  footer: { gap: spacing.md, paddingTop: spacing.xl },
  pickerList: { flexGrow: 0, flexShrink: 1 },
  pickerRow: { minHeight: layout.control, paddingVertical: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderBottomWidth: layout.border, borderColor: colors.border },
  pressed: { backgroundColor: colors.surface },
});
