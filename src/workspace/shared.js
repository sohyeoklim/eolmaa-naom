import AppButton from '../../components/ui/Button';
import { colors as designColors, spacing as space, radius as radii, typography as type, layout as measures } from '../../theme/tokens';
import React from 'react';
import { Alert, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { colors as c } from '../../theme';
import { InlineError } from '../../UX';
export const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
export const today = () => new Date().toLocaleDateString('sv-SE');
export const won = n => `${Number(n || 0).toLocaleString('ko-KR')}원`;
export const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
export const confirm = (title, message, action) => Platform.OS === 'web' ? (globalThis.confirm(`${title}\n${message}`) && action()) : Alert.alert(title, message, [{text:'취소',style:'cancel'},{text:'확인',onPress:action}]);

export const blankItem = () => ({ id: uid(), name: '', amount: '', mode: 'equal', people: [], shares: {} });

export function Button({children,onPress,secondary,danger,disabled,busy}) {return <AppButton onPress={onPress} variant={danger?'accent':secondary?'ghost':'primary'} disabled={disabled} busy={busy}>{children}</AppButton>;}
export function Field({ label, value, onChangeText, placeholder, numeric=false, secret=false, error='' }) { return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} style={[s.input,!!error&&{borderColor:c.error}]} value={String(value ?? '')} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={designColors.textSecondary} keyboardType={numeric ? 'number-pad' : 'default'} secureTextEntry={secret} autoCapitalize={secret ? 'none' : 'sentences'} /><InlineError>{error}</InlineError></View>; }
export function Chips({ people, selected, toggle, single=false }) { return <View style={s.chips}>{people.map(p => <TouchableOpacity accessibilityRole={single?"radio":"checkbox"} accessibilityState={{checked:selected.includes(p.id)}} key={p.id} onPress={() => toggle(p.id)} style={[s.chip, selected.includes(p.id) && s.chipOn]}><Text style={[s.chipText, selected.includes(p.id) && s.chipTextOn]}>{selected.includes(p.id)?"✓ ":""}{p.name}</Text></TouchableOpacity>)}</View>; }
export function Section({ title, children }) { return <View style={s.card}><Text style={s.section}>{title}</Text>{children}</View>; }

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.canvas },
  shell: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { paddingHorizontal: space.lg, paddingTop: space.xl, paddingBottom: space.xxl, maxWidth: measures.content, width: '100%', alignSelf: 'center' },
  header: { backgroundColor: c.paper, borderBottomWidth: 1, borderColor: c.line },
  top: { minHeight: 59, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, maxWidth: measures.content, width: '100%', alignSelf: 'center' },
  logo: { height: 42, width: 42, borderRadius: radii.card },
  brand: {fontFamily: type.bold,  fontSize: type.size.subtitle, fontWeight: '800', color: c.ink, letterSpacing: type.tracking.tight },
  back: { width: 44, minHeight: 48, justifyContent: 'center', alignItems: 'center', marginLeft: -space.sm },
  backText: {fontFamily: type.regular,  fontSize: type.size.hero, color: c.primary },
  backDisabled: {fontFamily: type.regular,  color: c.line },
  title: {fontFamily: type.bold,  fontSize: type.size.hero, fontWeight: '800', lineHeight: type.line.hero, color: c.ink, marginBottom: space.sm, letterSpacing: type.tracking.tight },
  sub: {fontFamily: type.regular,  fontSize: type.size.body, color: c.muted, lineHeight: type.line.body, marginBottom: space.md },
  section: {fontFamily: type.bold,  fontSize: type.size.body, fontWeight: '700', color: c.ink, marginBottom: space.sm },
  card: { backgroundColor: c.paper, borderRadius: radii.card, padding: space.lg, marginBottom: space.md, borderWidth: 1, borderColor: c.line },
  resultHero: { backgroundColor: c.mint, borderRadius: radii.card, padding: space.lg, marginBottom: space.lg },
  button: { backgroundColor: c.primary, borderRadius: radii.button, minHeight: 48, padding: space.md, alignItems: 'center', justifyContent: 'center', marginTop: space.sm, marginBottom: space.xs },
  buttonText: {fontFamily: type.bold,  color: c.paper, fontSize: type.size.body, fontWeight: '700' },
  secondary: { backgroundColor: c.mint },
  secondaryText: {fontFamily: type.regular,  color: c.primaryDark },
  danger: { backgroundColor: c.error },
  field: { marginBottom: space.md },
  label: {fontFamily: type.bold,  fontSize: type.size.label, fontWeight: '700', color: c.ink, marginBottom: space.sm },
  input: {fontFamily: type.regular,  borderWidth: 1, borderColor: c.line, borderRadius: radii.button, paddingHorizontal: space.md, paddingVertical: space.md, fontSize: type.size.body, color: c.ink, backgroundColor: designColors.surface },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginVertical: space.sm },
  chip: { paddingHorizontal: space.md, minHeight: 44, justifyContent: 'center', backgroundColor: c.neutral, borderRadius: radii.button },
  chipOn: { backgroundColor: c.primary },
  chipText: {fontFamily: type.regular,  color: c.muted, fontSize: type.size.label },
  chipTextOn: {fontFamily: type.regular,  color: designColors.onPrimary, fontSize: type.size.label },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  muted: {fontFamily: type.regular,  color: c.muted, fontSize: type.size.small, lineHeight: type.line.caption },
  eyebrow: {fontFamily: type.bold,  fontSize: type.size.small, fontWeight: '800', color: c.primary, marginBottom: space.sm },
  link: {fontFamily: type.bold,  color: c.primary, fontWeight: '700', paddingVertical: space.sm },
  warning: {fontFamily: type.regular,  color: designColors.textSecondary, backgroundColor: c.yellow, padding: space.md, borderRadius: radii.card, marginBottom: space.md, lineHeight: type.line.caption },
  transfer: { paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: c.line },
  transferText: {fontFamily: type.bold,  fontSize: type.size.subtitle, fontWeight: '700', color: c.primaryDark, marginBottom: space.xs },
  detail: { paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: c.line },
  body: {fontFamily: type.regular,  fontSize: type.size.label, color: c.ink },
  foot: {fontFamily: type.regular,  fontSize: type.size.small, lineHeight: type.line.caption, color: c.muted, marginTop: space.xl },
  footer: { backgroundColor: c.paper, borderTopWidth: 1, borderColor: c.line },
  footerInner: { paddingHorizontal: space.lg, paddingVertical: space.sm, maxWidth: measures.content, width: '100%', alignSelf: 'center' },
});

