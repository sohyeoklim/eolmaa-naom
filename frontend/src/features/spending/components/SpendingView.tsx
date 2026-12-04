import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AmountText, Button, EmptyState } from '../../../shared/components/ui';
import Sheet from '../../../shared/components/ui/Sheet';
import { CalendarField } from '../../../shared/components/CalendarField';
import { colors, layout, radius, spacing, textStyles, typography } from '../../../shared/theme/tokens';
const { expenseCategories } = require('../../expense/utils/expense-categories');
const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

type DetailGroup = ReturnType<typeof import('../utils/spending').closedSpendingGroups>[number];
type DetailRecord = ReturnType<typeof import('../utils/spending').spendingRecords>['records'][number];
type DetailRow = { type: 'group'; group: DetailGroup } | { type: 'expense'; record: DetailRecord };
type IconName = React.ComponentProps<typeof Ionicons>['name'];

function Chip({ children, selected, onPress, label }: any) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [s.chip, selected && s.chipOn, pressed && s.pressed]}><Text style={[s.label, selected && s.selectedText]}>{children}</Text></Pressable>;
}

function Breakdown({ title, data, total, onSelect, selectedId, category = false }: any) {
  const maximum = Math.max(1, ...data.map((item: any) => item.amount));
  return <View style={s.section}>
    <Text accessibilityRole="header" style={s.heading}>{title}</Text>
    {!data.length ? <Text style={s.caption}>선택한 기간에 소비 내역이 없어요.</Text> : data.map((item: any) => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: selectedId === item.id }} accessibilityLabel={`${item.label}, ${won(item.amount)}${category ? `, ${total ? (item.amount / total * 100).toFixed(1) : 0}%` : ''}, 내역 필터`} onPress={() => onSelect(selectedId === item.id ? '' : item.id)} style={({ pressed }) => [s.breakdown, selectedId === item.id && s.chosenRow, pressed && s.pressed]}>
      <View style={s.row}><Text style={[s.label, s.grow]}>{item.label}</Text><Text style={s.numeric}>{won(item.amount)}{category ? ` · ${item.percentage.toFixed(1)}%` : ''}</Text></View>
      <View style={s.track}><View style={[s.bar, { width: `${item.amount / maximum * 100}%` }]}/></View>
    </Pressable>)}
  </View>;
}

export default function SpendingView({ result, source, groups, mappingGroups, getMemberId, onMapMember, period, onPeriod, custom, onCustom, today, filters, onFilters, onOpenGroup, onOpenExpense }: any) {
  const [picker, setPicker] = useState('');
  const [mappingGroupId, setMappingGroupId] = useState('');
  const [mappingMemberId, setMappingMemberId] = useState('');
  const [mappingBusy, setMappingBusy] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set());
  const { summary, range, previous, trend, error } = result;
  const detailGroups: DetailGroup[] = result.detailGroups || [];
  const detailCount = detailGroups.reduce((count, group) => count + group.records.length, 0);
  const detailRows = detailGroups.flatMap<DetailRow>(group => {
    const rows: DetailRow[] = [{ type: 'group', group }];
    if (expandedGroups.has(group.id)) {
      for (const record of group.records) rows.push({ type: 'expense', record });
    }
    return rows;
  });
  const toggleGroup = (id: string) => setExpandedGroups(current => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const categories = [...expenseCategories, { id: 'uncategorized', label: '미분류' }];
  const selectedGroup = groups.find((group: any) => group.id === filters.eventId);
  const selectedCategory = categories.find((category: any) => category.id === filters.categoryId);
  const hasActiveFilters = Boolean(filters.eventId || filters.categoryId);
  const mappingGroup = mappingGroups.find((group: any) => group.id === mappingGroupId);
  async function saveMapping() {
    if (mappingBusy) return;
    setMappingBusy(true);
    try { if (await onMapMember(mappingGroupId, mappingMemberId)) setPicker(''); }
    finally { setMappingBusy(false); }
  }
  const difference = previous ? summary.amount - previous.amount : 0;
  const maxTrend = Math.max(1, ...(trend || []).map((month: any) => month.amount));
  const pickerTitle = picker === 'group' ? '모임 선택' : picker === 'category' ? '카테고리 선택' : picker === 'memberPeople' ? `${mappingGroup?.name || '모임'} · 나는 누구인가요?` : '모임별 내 멤버 설정';
  const pickerData = picker === 'group' ? [{ id: '', name: '전체 모임' }, ...groups] : picker === 'category' ? [{ id: '', name: '전체 카테고리' }, ...categories.map((category: any) => ({ id: category.id, name: category.label }))] : picker === 'memberPeople' ? mappingGroup?.people || [] : mappingGroups;
  const changeFilter = (key: string, value: string) => onFilters({ ...filters, [key]: value });
  const header = <View style={s.header}>
    <Text style={s.caption}>여러 모임에서 내가 부담한 금액을 한눈에 확인하세요.</Text>
    <View style={s.wrap}>{[{ id: 'month', label: '이번 달' }, { id: 'lastMonth', label: '지난달' }, { id: 'year', label: '올해' }, { id: 'all', label: '전체' }, { id: 'custom', label: '직접 선택' }].map(option => <Chip key={option.id} selected={period === option.id} onPress={() => onPeriod(option.id)}>{option.label}</Chip>)}</View>
    {period === 'custom' && <View style={s.section}><CalendarField label="시작일" value={custom.start} minDate={undefined} maxDate={today} yearSelection onChange={(start: string) => onCustom({ ...custom, start })}/><CalendarField label="종료일" value={custom.end} minDate={custom.start} maxDate={today} yearSelection onChange={(end: string) => onCustom({ ...custom, end })}/></View>}
    <View style={s.wrap}>
      <Chip selected={!!filters.eventId} onPress={() => setPicker('group')}>{selectedGroup?.name || (filters.eventId ? '선택한 모임' : '전체 모임')} ▾</Chip>
      <Chip selected={!!filters.categoryId} onPress={() => setPicker('category')}>{selectedCategory?.label || '전체 카테고리'} ▾</Chip>
      {hasActiveFilters && <Button variant="ghost" onPress={() => onFilters({ eventId: '', categoryId: '' })}>필터 해제</Button>}
    </View>
    {source.missingGroups.length > 0 && <View style={s.notice}>
      <Text style={s.label}>내 멤버 확인이 필요한 모임 {source.missingGroups.length}개</Text>
      <Text style={s.caption}>본인이 누구인지 확인되지 않은 모임은 소비 통계에서 제외했어요.</Text>
      {mappingGroups.length > 0 && <Button variant="ghost" onPress={() => setPicker('memberGroups')}>내 멤버 선택하고 통계에 포함</Button>}
      {source.missingGroups.filter((group: any) => !mappingGroups.some((item: any) => item.id === group.id)).map((group: any) => <Button key={group.id} variant="ghost" onPress={() => onOpenGroup(group.id)}>{group.name} · 회원 연결 확인</Button>)}
    </View>}
    {source.issues.length > 0 && <View accessibilityRole="alert" style={s.notice}><Text style={s.error}>날짜나 부담액 확인이 필요한 지출 {source.issues.length}건은 집계에서 제외했어요.</Text>{[...new Map(source.issues.map((issue: any) => [issue.eventId, issue])).values()].map((issue: any) => <Button key={issue.eventId} variant="ghost" onPress={() => onOpenGroup(issue.eventId)}>{issue.eventName} 내역 확인</Button>)}</View>}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {summary && <>
      <View style={s.total} accessibilityLiveRegion="polite">
        <Text style={s.caption}>{range.start ? `${range.start} ~ ${range.end}` : `기록 시작 ~ ${range.end}`}</Text>
        <Text style={s.label}>순수 사용 금액</Text>
        <AmountText value={summary.amount} tone="neutral" large/>
        {previous && <Text style={s.caption}>{range.comparison.label}보다 {difference === 0 ? '같아요' : `${won(Math.abs(difference))} ${difference > 0 ? '더 썼어요' : '덜 썼어요'}`}</Text>}
        {previous && <Text style={s.caption}>비교 기간 {range.comparison.start} ~ {range.comparison.end} · {won(previous.amount)}</Text>}
        <View style={s.row}><Text style={s.caption}>내가 결제한 금액</Text><AmountText value={summary.paid} tone="neutral"/></View>
        <Text style={s.caption}>관련 지출 {summary.count}건 · 모임 {summary.groupCount}개</Text>
      </View>
      <View style={s.section}>
        <Text accessibilityRole="header" style={s.heading}>월별 사용금액</Text>
        {trend.map((month: any) => <View key={month.month} accessible accessibilityLabel={`${month.label}, ${won(month.amount)}`} style={s.trendRow}><Text style={s.month}>{month.label}</Text><View style={[s.track, s.grow]}><View style={[s.bar, { width: `${month.amount / maxTrend * 100}%` }]}/></View><Text style={s.numeric}>{won(month.amount)}</Text></View>)}
      </View>
      <Breakdown title="카테고리별 사용금액" data={summary.categories} total={summary.amount} category selectedId={filters.categoryId} onSelect={(id: string) => changeFilter('categoryId', id)}/>
      <Breakdown title="모임별 사용금액" data={summary.groups} total={summary.amount} selectedId={filters.eventId} onSelect={(id: string) => changeFilter('eventId', id)}/>
      <View style={s.detailHeading}>
        <View style={s.row}><Text accessibilityRole="header" style={s.heading}>상세 소비 내역</Text><Text style={s.caption}>모임 {detailGroups.length}개 · 지출 {detailCount}건</Text></View>
        <Text style={s.caption}>모임 끝내기를 완료한 모임의 지출만 보여요.</Text>
      </View>
    </>}
  </View>;
  return <>
    <FlatList data={detailRows} keyExtractor={item => item.type === 'group' ? `group:${item.group.id}` : `expense:${item.record.key}`} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" ListHeaderComponent={header}
      ListEmptyComponent={!error ? <EmptyState title="표시할 종료 모임 지출이 없어요" message="선택한 기간과 필터에 해당하는 종료 모임의 지출이 여기에 표시돼요."/> : undefined}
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
        return <Pressable accessibilityRole="button" accessibilityLabel={`${item.date}, ${item.name}, ${item.eventName}, 내 부담 ${won(item.amount)}${item.paid ? `, 내 결제 ${won(item.paid)}` : ''}, 지출 상세 보기`} onPress={() => onOpenExpense(item)} style={({ pressed }) => [s.expense, pressed && s.pressed]}>
          <View style={s.expenseTop}><View style={s.icon}><Ionicons name={item.icon as IconName} size={layout.icon} color={colors.positive}/></View><View style={s.grow}><Text style={s.label}>{item.name}</Text><Text style={s.caption}>{item.date} · {item.categoryLabel}</Text></View><Ionicons name="chevron-forward-outline" size={layout.iconSmall} color={colors.textSecondary}/></View>
          <View style={s.row}><Text style={s.caption}>내 부담액</Text><AmountText value={item.amount} tone="neutral"/></View>
          <Text style={s.caption}>{item.paid ? `내가 ${won(item.paid)} 결제` : `전체 결제금액 ${won(item.total)}`}</Text>
        </Pressable>;
      }}
      ListFooterComponent={mappingGroups.length > 0 ? <View style={s.footer}><Button variant="ghost" onPress={() => setPicker('memberGroups')}>모임별 내 멤버 설정</Button></View> : undefined}/>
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
  section: { gap: spacing.md },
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
  notice: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.surface },
  breakdown: { gap: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  chosenRow: { backgroundColor: colors.primarySoft, borderRadius: radius.button },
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
