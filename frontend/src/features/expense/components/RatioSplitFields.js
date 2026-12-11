import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { colors, spacing, radius, typography, layout } from '../../../shared/theme/tokens';
import { InlineError } from '../../../shared/components/feedback';
const { ratioUnits, validateRatios, ratioPreview,fillRemainingRatios } = require('../utils/ratio-split');
const won = amount => `${amount.toLocaleString('ko-KR')}원`;

export default function RatioSplitFields({ item, people, onChange, submitted,inputRef }) {
  const selected = people.filter(person => (item.people || []).includes(person.id));
  const ids = selected.map(person => person.id);
  const ratios = item.ratios || {};
  const total = ids.reduce((sum, id) => sum + (ratioUnits(ratios[id]) ?? 0), 0) / 100;
  const hasAmount = String(item.amount ?? '').trim() !== '' && Number.isSafeInteger(Number(item.amount)) && Number(item.amount) > 0;
  const estimates = ratioPreview(hasAmount ? Number(item.amount) : NaN, ratios, ids, people.map(person => person.id));
  let error = '';
  try { validateRatios(ratios, ids, people.map(person => person.id)); } catch (e) { error = e.message; }
  const presets = ids.length === 2 ? [[60, 40], [50, 50]] : ids.length === 3 ? [[50, 30, 20]] : [];
  const apply = values => onChange({ ratios: Object.fromEntries(ids.map((id, index) => [id, String(values[index])])) });
  const complete = !error;
  const remaining=fillRemainingRatios(ratios,ids);
  const focusId=ids.find(id=>ratioUnits(ratios[id])===null)||ids[0];
  const allocated = Object.values(estimates).reduce((sum, value) => sum + (value ?? 0), 0);
  return <View style={s.stack}>
    {presets.length > 0 && <View style={s.presets}>
      {presets.map(values => {
        const active = values.every((value, index) => ratioUnits(ratios[ids[index]]) === value * 100);
        return <TouchableOpacity key={values.join(':')} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`선택한 멤버 순서로 ${values.join(' 대 ')} 비율 적용`} style={[s.preset, active && s.presetOn]} onPress={() => apply(values)}><Text style={s.presetText}>{values.join(' : ')}</Text></TouchableOpacity>;
      })}
    </View>}
    <Text style={s.hint}>선택한 멤버 순서대로 비율이 적용돼요. 각 비율은 직접 수정할 수 있어요.</Text>
    {selected.map(person => <View key={person.id} style={s.member}>
      <View style={s.memberInfo}><Text style={s.name}>{person.name}</Text><Text style={s.hint}>예상 배분 금액 <Text style={s.estimate}>{estimates[person.id] == null ? '—' : won(estimates[person.id])}</Text></Text></View>
      <View style={s.field}><TextInput ref={person.id===focusId?inputRef:undefined} accessibilityLabel={`${person.name} 비율 (%)`} style={s.input} keyboardType="decimal-pad" inputMode="decimal" value={String(ratios[person.id] ?? '')} placeholder="0" placeholderTextColor={colors.textSecondary} maxLength={7} onChangeText={value => {
        if (/^\d{0,3}(?:\.\d{0,2})?$/.test(value)) onChange({ ratios: { ...ratios, [person.id]: value } });
      }}/><Text style={s.unit}>%</Text></View>
    </View>)}
    <View accessibilityLiveRegion="polite" style={s.summary}>
      <Text style={s.name}>합계 {total}% / 100%</Text>
      <Text style={submitted&&!complete ? s.error : s.hint}>{complete ? '분배 준비 완료' : total > 100 ? `${Math.round((total - 100) * 100) / 100}% 초과했어요` : total < 100 ? `${Math.round((100 - total) * 100) / 100}% 남았어요` : '비율 입력을 마쳐 주세요'}</Text>
    </View>
    <InlineError>{submitted?error:''}</InlineError>
    {!!remaining&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="입력한 비율을 유지하고 빈 칸에 남은 비율 채우기" style={s.preset} onPress={()=>onChange({ratios:remaining})}><Text style={s.presetText}>빈 칸에 남은 비율 채우기</Text></TouchableOpacity>}
    {hasAmount && ids.length > 0 && <Text accessibilityLiveRegion="polite" style={s.hint}>예상 배분 합계 {won(allocated)}{complete ? ' · 총액과 일치' : ' · 입력 중'}</Text>}
    <Text style={s.hint}>{hasAmount ? '원 미만의 잔여가 큰 멤버부터 1원씩 배분하며, 같으면 멤버 순서를 따라요.' : '총 결제 금액을 입력하면 예상 배분 금액을 볼 수 있어요.'}</Text>
  </View>;
}

const s = StyleSheet.create({
  stack: { gap: spacing.md },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  preset: { minHeight: layout.touch, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.button },
  presetOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  presetText: { fontFamily: typography.semibold, fontSize: typography.size.label, color: colors.positive },
  member: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  memberInfo: { flex: 1, minWidth: 0, gap: spacing.xs },
  name: { fontFamily: typography.semibold, fontSize: typography.size.body, color: colors.textPrimary },
  hint: { fontFamily: typography.regular, fontSize: typography.size.small, lineHeight: typography.line.caption, color: colors.textSecondary },
  estimate: { fontFamily: typography.semibold, color: colors.textPrimary, fontVariant: typography.tabular },
  field: { width: 96, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.button, backgroundColor: colors.surface },
  input: { flex: 1, minWidth: 0, minHeight: layout.control, fontFamily: typography.regular, fontSize: typography.size.body, color: colors.textPrimary, fontVariant: typography.tabular },
  unit: { fontFamily: typography.regular, fontSize: typography.size.body, color: colors.textSecondary },
  summary: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm },
  error: { fontFamily: typography.regular, fontSize: typography.size.small, lineHeight: typography.line.caption, color: colors.error },
});
