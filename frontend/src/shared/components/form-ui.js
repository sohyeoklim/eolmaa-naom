import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { colors as designColors, spacing as space, radius as radii, typography as type, layout as measures } from '../theme/tokens';
import { colors as c } from '../theme/compat';
import { InlineError } from './feedback';
import AppButton from './ui/Button';
const { wonDigits, formatWonDigits } = require('../utils/won');
export const styles = StyleSheet.create({
  page: { gap: space.lg },
  kicker: {fontFamily: type.bold,  fontSize: type.size.small, color: c.primary, fontWeight: '700' },
  hero: {fontFamily: type.bold,  fontSize: type.size.hero, lineHeight: type.line.hero, fontWeight: '800', letterSpacing: type.tracking.tight, color: c.ink },
  subtitle: {fontFamily: type.regular,  fontSize: type.size.body, lineHeight: type.line.body, color: c.muted },
  card: { backgroundColor: c.paper, borderWidth: 1, borderColor: c.line, borderRadius: radii.card, padding: space.lg, gap: space.md },
  title: {fontFamily: type.bold,  fontSize: type.size.subtitle, fontWeight: '800', color: c.ink, letterSpacing: type.tracking.tight },
  label: {fontFamily: type.bold,  fontSize: type.size.label, fontWeight: '700', color: c.ink, marginBottom: space.sm },
  input: {fontFamily: type.regular, borderWidth: 1, borderColor: c.line, borderRadius: radii.button, paddingHorizontal: space.md, paddingVertical: space.sm, fontSize: type.size.body, backgroundColor: designColors.surface, color: c.ink, minHeight: measures.control, minWidth: 0, flexShrink: 0, textAlignVertical: 'center', includeFontPadding: true },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { paddingHorizontal: space.md, justifyContent: 'center', minHeight: 44, borderRadius: radii.button, borderWidth: 1, borderColor: c.line, backgroundColor: c.paper },
  on: { backgroundColor: c.mint, borderColor: c.primary },
  chipText: {fontFamily: type.regular,  color: c.muted, fontSize: type.size.label },
  onText: {fontFamily: type.bold,  color: c.primaryDark, fontWeight: '700' },
  button: { backgroundColor: c.primary, borderRadius: radii.button, padding: space.lg, alignItems: 'center', justifyContent: 'center', minHeight: 50 },
  buttonText: {fontFamily: type.bold,  fontSize: type.size.body, fontWeight: '700', color: c.paper },
  quiet: { backgroundColor: c.mint },
  quietText: {fontFamily: type.regular,  color: c.primaryDark },
  hint: {fontFamily: type.regular,  color: c.muted, fontSize: type.size.small, lineHeight: type.line.caption },
  rule: { height: 1, backgroundColor: c.line },
  amount: {fontFamily: type.bold,  fontSize: type.size.title, fontWeight: '800', color: c.ink, letterSpacing: type.tracking.tight, fontVariant: ['tabular-nums'] },
  mutedCard: { backgroundColor: c.neutral },
  mutedText: {fontFamily: type.regular,  color: c.muted },
  tag: {fontFamily: type.bold,  color: c.primaryDark, fontSize: type.size.caption, fontWeight: '700', backgroundColor: c.mint, paddingHorizontal: space.sm, paddingVertical: space.xs, borderRadius: radii.button, alignSelf: 'flex-start' },
  error: {fontFamily: type.regular,  color: c.error, fontSize: type.size.small, lineHeight: type.line.caption },
  small: {fontFamily: type.regular,  fontSize: type.size.small, color: c.muted, lineHeight: type.line.caption },
  line: { paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: c.line },
  link: {fontFamily: type.bold,  color: c.primary, fontSize: type.size.label, fontWeight: '700' },
  total: { backgroundColor: c.mint, borderRadius: radii.card, padding: space.lg, gap: space.sm },
  check: {fontFamily: type.bold,  color: c.primaryDark, fontSize: type.size.small, fontWeight: '700' },
  stack: { gap: space.xs },
  grow: { flex: 1, minWidth: 0 },
  cover: { backgroundColor: c.primaryDark, padding: space.xl, borderRadius: radii.card, gap: space.lg, overflow: 'hidden' },
  coverName: {fontFamily: type.bold,  color: c.paper, fontSize: type.size.title, lineHeight: type.line.title, fontWeight: '800', letterSpacing: type.tracking.tight },
  coverMeta: {fontFamily: type.regular,  color: designColors.textSecondary, fontSize: type.size.small, lineHeight: type.line.caption },
  coverAmount: {fontFamily: type.bold,  color: c.paper, fontSize: type.size.title, fontWeight: '800', fontVariant: ['tabular-nums'] },
  coverRule: { height: 1, backgroundColor: designColors.border },
  coverButton: { backgroundColor: c.yellow },
  coverButtonText: {fontFamily: type.regular,  color: c.ink },
  list: { backgroundColor: c.paper, borderWidth: 1, borderColor: c.line, borderRadius: radii.card, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68, paddingHorizontal: space.md, paddingVertical: space.md },
  divided: { borderTopWidth: 1, borderTopColor: c.line },
  icon: { width: 39, height: 39, borderRadius: radii.card, alignItems: 'center', justifyContent: 'center', backgroundColor: c.mint },
  iconText: {fontFamily: type.bold,  color: c.primaryDark, fontSize: type.size.subtitle, fontWeight: '700' },
  rowName: {fontFamily: type.bold,  color: c.ink, fontSize: type.size.body, fontWeight: '750' },
  rowAmount: {fontFamily: type.bold,  color: c.ink, fontSize: type.size.body, fontWeight: '750', fontVariant: ['tabular-nums'] },
  arrow: {fontFamily: type.regular,  fontSize: type.size.subtitle, color: c.primary, paddingLeft: space.none },
  inlineButton: { minHeight: 44, justifyContent: 'center' },
  amountField: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  amountInput: {fontFamily: type.bold, flex: 1, minWidth: 0, color: c.ink, fontSize: type.size.hero, minHeight: measures.fab, paddingVertical:space.sm, paddingHorizontal:0, textAlignVertical:'center', includeFontPadding:true, fontVariant: type.tabular },
  amountCurrency: {fontFamily:type.regular,color:c.muted,fontSize:type.size.title,includeFontPadding:true},
  moneyField: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: c.line, borderRadius: radii.card, paddingHorizontal: space.md, backgroundColor: designColors.surface },
  moneyInput: {fontFamily: type.regular, flex: 1, minWidth: 0, minHeight: measures.control, paddingVertical: space.sm, paddingHorizontal: 0, textAlignVertical: 'center', includeFontPadding: true, fontSize: type.size.body, color: c.ink, fontVariant: type.tabular },
  toggle: { width: 43, height: 25, borderRadius: radii.full, backgroundColor: designColors.border, padding: space.xs },
  toggleOn: { backgroundColor: c.primary, alignItems: 'flex-end' },
  toggleDot: { width: 19, height: 19, borderRadius: radii.full, backgroundColor: c.paper },
});

export function Action({children,onPress,quiet,disabled,busy}) { return <AppButton onPress={onPress} variant={quiet?'ghost':'primary'} disabled={disabled} busy={busy}>{children}</AppButton>; }

export function MoneyInput({ label, value, onChangeText, placeholder, large, error,inputRef=undefined }) {
  const [focused,setFocused]=useState(false);
  return (
    <View>
      <Text style={t.label}>{label.replace(' (원)', '')}</Text>
      <View style={[large ? t.amountField : t.moneyField,focused && (large ? {borderBottomWidth:2,borderColor:c.primary} : {borderColor:c.primary}),!!error&&{borderColor:c.error,...(large?{borderBottomWidth:2}:{})}]}>
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          onFocus={()=>setFocused(true)}
          onBlur={()=>setFocused(false)}
          style={large ? t.amountInput : t.moneyInput}
          value={formatWonDigits(value)}
          onChangeText={text => {
            const digits = wonDigits(text);
            if (digits !== null) onChangeText(digits);
          }}
          keyboardType="number-pad"
          inputMode="numeric"
          placeholder={placeholder}
          placeholderTextColor={designColors.textSecondary}
        />
        <Text style={t.small}>원</Text>
      </View>
      <InlineError>{error}</InlineError>
    </View>
  );
}

export function Input({label,value,onChangeText,placeholder,numeric,autoFocus,onSubmitEditing,error,inputMode,maxLength,autoCapitalize,inputRef=undefined}) {
  const [focused,setFocused]=useState(false);
  if (numeric) return <MoneyInput inputRef={inputRef} label={label} value={value} onChangeText={onChangeText} placeholder={placeholder} error={error}/>;
  return <View><Text style={t.label}>{label}</Text><TextInput ref={inputRef} accessibilityLabel={label} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={[t.input,focused&&{borderColor:c.primary},error&&{borderColor:c.error}]} value={String(value??'')} onChangeText={onChangeText} inputMode={inputMode} placeholder={placeholder} autoFocus={autoFocus} onSubmitEditing={onSubmitEditing} maxLength={maxLength} autoCapitalize={autoCapitalize}/><InlineError>{error}</InlineError></View>;
}

export function People({people,selected,onPress}) {return <View style={t.wrap}>{people.map(p=><TouchableOpacity accessibilityRole="checkbox" accessibilityLabel={`${p.name} 함께 나눌 멤버`} accessibilityState={{checked:selected.includes(p.id)}} key={p.id} style={[t.chip,selected.includes(p.id)&&t.on]} onPress={()=>onPress(p.id)}><Text style={[t.chipText,selected.includes(p.id)&&t.onText]}>{selected.includes(p.id)?'✓ ':''}{p.name}</Text></TouchableOpacity>)}</View>;}
const t = styles;
