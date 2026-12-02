import { colors as designColors, spacing as space, radius as radii, typography as type, layout as measures } from './theme/tokens';
import { InlineError, Help, PersonSelect, Segments } from './UX';
import React, { useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AmountText, AvatarStack, Button as AppButton, CategoryPicker } from './components/ui';
import { colors, layout, radius, spacing, typography } from './theme/tokens';
import { colors as c } from './theme';
import { CalendarField } from './CalendarField';
import RatioSplitFields from './components/RatioSplitFields';
const { equalRatios } = require('./ratio-split');
const { allocations } = require('./settlement');
const { normalizeExpense, directItemTotal, directItems } = require('./expense-draft');
const { activeParticipantIds } = require('./event-draft');
const {getRound,expenseMemberIds,segmentItems}=require('./rounds');
const { describeExpense, expenseItemLabel } = require('./settlement-summary');
const { wonDigits, formatWonDigits } = require('./won');
const { alcoholCategoryId, expenseCategory } = require('./expense-categories');
const { isForeignCurrency, foreignMoney, foreignDirectTotal, seedForeignShares } = require('./travel-expenses');
const money = n => `${Number(n || 0).toLocaleString('ko-KR')}원`;
export const styles = StyleSheet.create({
  page: { gap: space.lg },
  kicker: {fontFamily: type.bold,  fontSize: type.size.small, color: c.primary, fontWeight: '700' },
  hero: {fontFamily: type.bold,  fontSize: type.size.hero, lineHeight: type.line.hero, fontWeight: '800', letterSpacing: type.tracking.tight, color: c.ink },
  subtitle: {fontFamily: type.regular,  fontSize: type.size.body, lineHeight: type.line.body, color: c.muted },
  card: { backgroundColor: c.paper, borderWidth: 1, borderColor: c.line, borderRadius: radii.card, padding: space.lg, gap: space.md },
  title: {fontFamily: type.bold,  fontSize: type.size.subtitle, fontWeight: '800', color: c.ink, letterSpacing: type.tracking.tight },
  label: {fontFamily: type.bold,  fontSize: type.size.label, fontWeight: '700', color: c.ink, marginBottom: space.sm },
  input: {fontFamily: type.regular,  borderWidth: 1, borderColor: c.line, borderRadius: radii.button, padding: space.md, fontSize: type.size.body, backgroundColor: designColors.surface, color: c.ink, minHeight: 48 },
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
  amountInput: {fontFamily: type.bold, flex: 1, minWidth: 0, color: c.ink, fontSize: type.size.inputAmount, minHeight: type.line.inputAmount, fontVariant: type.tabular },
  amountCurrency: {fontFamily:type.regular,color:c.muted,fontSize:type.size.amount},
  moneyField: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: c.line, borderRadius: radii.card, paddingHorizontal: space.md, backgroundColor: designColors.surface },
  moneyInput: {fontFamily: type.regular,  flex: 1, minWidth: 0, minHeight: 48, fontSize: type.size.body, color: c.ink, fontVariant: ['tabular-nums'] },
  toggle: { width: 43, height: 25, borderRadius: radii.full, backgroundColor: designColors.border, padding: space.xs },
  toggleOn: { backgroundColor: c.primary, alignItems: 'flex-end' },
  toggleDot: { width: 19, height: 19, borderRadius: radii.full, backgroundColor: c.paper },
});
const t=styles;
export function Action({children,onPress,quiet,disabled,busy}) { return <AppButton onPress={onPress} variant={quiet?'ghost':'primary'} disabled={disabled} busy={busy}>{children}</AppButton>; }
function MoneyInput({ label, value, onChangeText, placeholder, large, error }) {
  const [focused,setFocused]=useState(false);
  return (
    <View>
      <Text style={t.label}>{label.replace(' (원)', '')}</Text>
      <View style={[large ? t.amountField : t.moneyField,focused && (large ? {borderBottomWidth:2,borderColor:c.primary} : {borderColor:c.primary}),!!error&&{borderColor:c.error,...(large?{borderBottomWidth:2}:{})}]}>
        {large && <Text style={t.amountCurrency}>₩</Text>}
        <TextInput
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
        {!large && <Text style={t.small}>원</Text>}
      </View>
      <InlineError>{error}</InlineError>
    </View>
  );
}

export function Input({label,value,onChangeText,placeholder,numeric,autoFocus,onSubmitEditing,error,inputMode}) {
  const [focused,setFocused]=useState(false);
  if (numeric) return <MoneyInput label={label} value={value} onChangeText={onChangeText} placeholder={placeholder} error={error}/>;
  return <View><Text style={t.label}>{label}</Text><TextInput accessibilityLabel={label} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={[t.input,focused&&{borderColor:c.primary},error&&{borderColor:c.error}]} value={String(value??'')} onChangeText={onChangeText} inputMode={inputMode} placeholder={placeholder} autoFocus={autoFocus} onSubmitEditing={onSubmitEditing}/><InlineError>{error}</InlineError></View>;
}
export function People({people,selected,onPress}) {return <View style={t.wrap}>{people.map(p=><TouchableOpacity accessibilityRole="checkbox" accessibilityState={{checked:selected.includes(p.id)}} key={p.id} style={[t.chip,selected.includes(p.id)&&t.on]} onPress={()=>onPress(p.id)}><Text style={[t.chipText,selected.includes(p.id)&&t.onText]}>{selected.includes(p.id)?'✓ ':''}{p.name}</Text></TouchableOpacity>)}</View>;}
function displayDate(date) {
  const [year, month, day] = date.split('-');
  if (!month || !day) return date;
  const prefix = Number(year) === new Date().getFullYear() ? '' : `${year}년 `;
  return `${prefix}${Number(month)}월 ${Number(day)}일`;
}

export function ExpenseDetails({ expense, event }) {
  const { payment, split, items } = describeExpense(expense, event.people);
  return (
    <View style={t.page}>
      <Text style={t.hero} accessibilityRole="header">{expense.name}</Text>
      <Text style={t.tag}>{expenseCategory(expense.category).label}</Text>
      <View style={t.card}>
        <Text style={t.small}>{displayDate(expense.date)}</Text>
        <Text style={t.title}>{payment}</Text>
        {expense.foreignPayment&&<Text style={t.small}>{expense.foreignPayment.rateDate} 기준 · {expense.foreignPayment.currency==='JPY'?'1엔':'1달러'} = {expense.foreignPayment.rate}원 · Frankfurter ECB</Text>}
        <Text style={t.subtitle}>{split}</Text>
        {items.map((item, index) => <Text key={index} style={t.small}>{item}</Text>)}
      </View>
      <Text style={t.small}>{event.readOnly?'공유 모임의 멤버는 조회만 가능해요. 지출 수정은 총무가 할 수 있어요.':'종료한 일정의 지출은 수정할 수 없어요.'}</Text>
    </View>
  );
}

export function PersonBreakdown({event,personId}) {
 const [open,setOpen]=useState(false);
 const ids=event.people.map(p=>p.id);
 return <View><Text style={t.link} onPress={()=>setOpen(!open)}>{open?'상세 내역 접기':'부담 · 결제 상세 보기'} {open?'−':'＋'}</Text>{open&&event.expenses.map(ex=>{
  const share=allocations(ex,ids)[personId];
  if (!share && ex.payer!==personId && !ex.items.some(it=>(it.exempt||[]).includes(personId))) return null;
  return <View style={t.line} key={ex.id}><Text style={t.label}>{ex.name}{ex.sponsored?' · 내가 살게':''}</Text><Text style={t.small}>부담 {money(share)}{ex.payer===personId?` · 결제 ${money(ex.amount)}`:''}</Text>{!ex.sponsored&&ex.items.filter(it=>it.amount>0).map((it,i)=>{const n=allocations({...ex,amount:it.amount,items:[it]},ids)[personId];return n||(it.exempt||[]).includes(personId)?<Text key={it.id||i} style={t.small}>↳ {expenseItemLabel(ex,it,i)} · {money(n)}{(it.exempt||[]).includes(personId)?' (비용 빼주기)':''}</Text>:null;})}</View>;
 })}</View>;
}
export function expensePreview(draft, people) {
  let expense;
  try {
    expense = normalizeExpense(draft);
    return { shares: allocations(expense, people.map(person => person.id)) };
  } catch (error) {
    const itemAmounts = expense?.items.map(item => item.amount);
    if (expense && !expense.sponsored && Number.isSafeInteger(expense.amount) && expense.amount > 0 &&
        itemAmounts.every(value => Number.isSafeInteger(value) && value >= 0)) {
      const total = itemAmounts.reduce((sum, value) => sum + value, 0);
      const difference = expense.amount - total;
      if (difference) {
        return { error: `항목 합계 ${money(total)} · 결제 금액보다 ${money(Math.abs(difference))} ${difference > 0 ? '부족해요' : '많아요'}.` };
      }
    }
    return { error: error.message, field: error.field };
  }
}

function newItem(people) {
  return { id: `${Date.now()}-${Math.random()}`, name: '', amount: '', mode: 'equal', people, shares: {} };
}

function Options({ children, title, open, onToggle }) {
  return (
    <View>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle} style={[t.row, t.inlineButton]}>
        <Text style={t.link}>{title}</Text>
        <Text style={t.arrow}>{open ? '−' : '+'}</Text>
      </TouchableOpacity>
      {open && children}
    </View>
  );
}

function ItemEditor({ item, index, people, showFields, canRemove, onChange, onRemove, segment=false, submitted, currency }) {
  const exemptions = item.exempt || [];
  const participants = item.people || [];
  const selected = participants.filter(id => !exemptions.includes(id));
  const direct = item.mode === 'direct';
  const ratio = item.mode === 'ratio';
  const foreign = isForeignCurrency(currency);
  const unit = foreign ? (currency==='JPY'?'엔':'달러') : '원';
  const shareKey = foreign ? 'foreignShares' : 'shares';
  const total = direct ? (foreign ? foreignDirectTotal([item],currency) : directItemTotal(item)) : null;
  const togglePerson = id => {
    const next = selected.includes(id) ? participants.filter(value => value !== id) : [...new Set([...participants, id])];
    onChange({ people: next, exempt: exemptions.filter(value => value !== id), ...(ratio ? { ratios: Object.fromEntries(next.map(memberId => [memberId, item.ratios?.[memberId] ?? ''])) } : {}) });
  };
  return (
    <View style={t.card}>
      {showFields && (
        <>
          {canRemove && <View style={t.row}><Text style={t.title}>항목 {index + 1}</Text><Text accessibilityRole="button" style={t.error} onPress={onRemove}>삭제</Text></View>}
          {segment?<Text style={t.title}>{item.name}</Text>:<Input label="메뉴 · 항목 이름" value={item.name} onChangeText={name => onChange({ name })} placeholder="예: 공동 메뉴" />}
          {!direct && <Input label={segment?`${item.name} 금액 (원)`:'항목 금액 (원)'} numeric value={item.amount} onChangeText={amount => onChange({ amount })} placeholder="0" />}
        </>
      )}
      {direct ? (
        <>
          {people.map(person => (
            <Input key={person.id} label={`${person.name} 부담액 (${unit})`} numeric={!foreign} inputMode={currency==='USD'?'decimal':'numeric'}
              value={item[shareKey]?.[person.id]} onChangeText={value => onChange({ [shareKey]: { ...item[shareKey], [person.id]: value } })} placeholder="부담하지 않으면 비워두세요" />
          ))}
          <View style={[t.row, t.total]}>
            <Text style={t.label}>항목 금액 합계</Text>
            <Text accessibilityLiveRegion="polite" style={Number.isSafeInteger(total) ? t.rowAmount : t.error}>
              {Number.isSafeInteger(total) ? (foreign?foreignMoney({currency,minorAmount:total}):money(total)) : '부담액을 확인해 주세요'}
            </Text>
          </View>
        </>
      ) : (
        <>
          <Text style={t.label}>함께 나눌 멤버</Text>
          <People people={people} selected={selected} onPress={togglePerson} />
          {ratio && <RatioSplitFields item={item} people={people} onChange={onChange} submitted={submitted}/>}
        </>
      )}
    </View>
  );
}

export function ExpenseEditor({ draft, setDraft, event, preview, onDelete, ask, notify, submitted, issue, fields, onAmountChange, totalNotice, scheduleControls, attendanceControls, currencyControls, foreign, currency, minorAmount }) {
  const firstItem = draft.items[0];
  const alcoholSplit = draft.splitMode === 'alcohol';
  const alcoholItem = alcoholSplit ? draft.items[1] : null;
  const nonDrinkers = alcoholItem?.exempt || [];
  const anchor = field => node => { fields.current[field] = node; };
  const fieldError = field => issue?.field===field ? issue.message : '';
  const alcoholError = field => fieldError(field) || (preview.field===field && (submitted || (field==='alcoholAmount' && !!alcoholItem?.amount && Number(draft.amount)>0)) ? preview.error : '');
  const [advancedOpen,setAdvancedOpen]=useState(draft.splitMode==='segments');
  const showFields = draft.items.some(item => item.mode === 'direct');
  const segmentSplit=draft.splitMode==='segments';
  const ratioSplit=firstItem?.mode==='ratio';
  const round=getRound(event,draft.roundId);
  const defaultMembers=()=>expenseMemberIds(event,draft.roundId,draft.attendanceSegmentId);
  const splitHint=alcoholSplit?'공동 비용은 참여자 전원이, 술값은 술을 마신 멤버만 균등하게 나눠요.':segmentSplit?'구간별 금액과 멤버는 고급 분배 설정에서 확인해요.':ratioSplit?'선택한 멤버의 비율 합계를 100%로 맞추면 총액에 따른 예상 배분 금액을 볼 수 있어요.':'균등은 선택한 멤버끼리 나누고, 금액은 부담액을, 비율은 퍼센트를 직접 입력해요.';
  const changeItem = (id, patch) => setDraft({ ...draft, items: draft.items.map(item => item.id === id ? { ...item, ...patch } : item) });
  const updateAmount = amount => {
    onAmountChange?.(amount);
    const followTotal = !segmentSplit && draft.items.length === 1 && firstItem.mode !== 'direct' && (!firstItem.amount || String(firstItem.amount) === String(draft.amount));
    setDraft({ ...draft, amount, items: followTotal ? [{ ...firstItem, amount }] : draft.items });
  };
  const addItem = () => setDraft({ ...draft, items: [...draft.items, { ...newItem(defaultMembers()), mode: 'direct' }] });
  const hasDetails = showFields||segmentSplit||ratioSplit||alcoholSplit;
  const currentMembers = () => {
    const included = showFields
      ? draft.items.flatMap(item => Object.entries((foreign?item.foreignShares:item.shares) || {}).filter(([, value]) => String(value).trim() !== '').map(([id]) => id))
      : draft.items.flatMap(item => (item.people || []).filter(id => !(item.exempt || []).includes(id)));
    return event.people.map(person => person.id).filter(id => included.includes(id));
  };
  const chooseDirect = () => {
    if (showFields) return;
    if (alcoholSplit && !preview.shares) return notify('술값 제외 설정을 확인해 주세요', preview.error);
    if(ratioSplit && !preview.shares)return notify('비율을 확인해 주세요',preview.error||'총액과 비율을 입력하면 예상 배분 금액을 유지한 채 금액별 입력으로 바꿀 수 있어요.');
    const items = alcoholSplit ? normalizeExpense(draft).items : draft.items;
    const direct = directItems(items,event.people.map(person => person.id));
    setDraft({ ...draft, splitMode:undefined, items: foreign ? seedForeignShares(direct,currency,minorAmount) : direct });
  };
  const chooseRatio = () => {
    if(ratioSplit)return;
    const convert=()=>{
      const members=currentMembers();
      setDraft({...draft,splitMode:undefined,items:[{...newItem(members),amount:draft.amount,mode:'ratio',ratios:equalRatios(members)}]});
    };
    if(alcoholSplit)ask('비율로 나눌까요?', '술값 제외 설정을 지우고, 현재 멤버의 균등 비율로 시작해요.', convert);
    else if(showFields||segmentSplit)ask('비율로 나눌까요?','입력한 메뉴와 분배 항목을 하나로 합치고, 현재 부담 멤버의 균등 비율로 시작해요. 총 결제 금액은 유지되며 비율은 직접 바꿀 수 있어요.',convert);
    else convert();
  };
  const withoutAlcohol = category => ({ ...draft, category, splitMode: undefined, items: [{ ...newItem(firstItem.people), amount: draft.amount }] });
  const chooseSimple = () => {
    if (!hasDetails) return;
    if (alcoholSplit) return ask('균등으로 나눌까요?', '술값 제외 설정을 지우고 현재 선택한 멤버끼리 총액을 나눠요.', () => setDraft(withoutAlcohol(draft.category)));
    ask('N빵으로 다시 나눌까요?', '입력한 메뉴와 멤버별 금액을 초기화하고, 총 결제 금액을 현재 참여 중인 사람끼리 균등하게 나눠요.', () => {
      setDraft({ ...draft, splitMode:undefined, items: [{ ...newItem(defaultMembers()), amount: draft.amount }] });
    });
  };
  const chooseCategory = category => {
    if (alcoholSplit && category !== alcoholCategoryId) {
      return ask('카테고리를 바꿀까요?', '술값 제외 설정을 지우고 현재 선택한 멤버끼리 총액을 균등하게 나눠요.', () => setDraft(withoutAlcohol(category)));
    }
    setDraft({ ...draft, category });
  };
  const chooseAlcohol = () => {
    if (alcoholSplit) return;
    const enable = () => {
      const selected = currentMembers();
      const members = selected.length ? selected : defaultMembers();
      setDraft({ ...draft, splitMode: 'alcohol', items: [newItem(members), { ...newItem(members), name: '술값', exempt: [] }] });
    };
    if (hasDetails) return ask('술값을 따로 나눌까요?', '기존 분배 항목을 지우고 공동 비용과 술값을 따로 나눠요.', enable);
    enable();
  };
  const changeAlcoholMembers = id => {
    const people = firstItem.people.includes(id) ? firstItem.people.filter(member => member !== id) : [...firstItem.people, id];
    setDraft({ ...draft, items: [{ ...firstItem, people }, { ...alcoholItem, people, exempt: nonDrinkers.filter(member => people.includes(member)) }] });
  };
  const chooseSegments=()=>{if(segmentSplit){setAdvancedOpen(true);return;}ask('구간별로 나눌까요?','기존 분배 항목을 초기화하고 멤버 구성이 바뀐 시점별 금액을 입력해요. 기록된 멤버는 구간마다 자동 선택되며 직접 조정할 수 있어요.',()=>{setDraft({...draft,splitMode:'segments',items:segmentItems(event,draft.roundId,()=>newItem([]).id)});setAdvancedOpen(true);});};
  const splitActions = { equal: chooseSimple, direct: chooseDirect, ratio: chooseRatio, alcohol: chooseAlcohol, segments: () => setAdvancedOpen(true) };

  return (
    <View style={t.page} ref={anchor('root')} collapsable={false}>
      <View style={t.card} ref={anchor('amount')} collapsable={false}>
        {currencyControls}
        {!foreign && <MoneyInput large label="총 결제 금액 (원)" value={draft.amount} onChangeText={updateAmount} placeholder="0"
          error={fieldError('amount') || (submitted && (!Number.isSafeInteger(Number(draft.amount)) || Number(draft.amount)<=0) ? '총 결제 금액을 0원보다 큰 정수로 입력해 주세요.' : '')}/>}
        {totalNotice}
      </View>
      {scheduleControls}
      <View style={t.card} ref={anchor('payer')} collapsable={false}>
        <View style={t.row}><Text style={t.title}>함께한 멤버</Text><AvatarStack people={event.people}/></View>
        <PersonSelect people={event.people} value={draft.payer} onChange={payer=>setDraft({...draft,payer})}/>
        <InlineError>{fieldError('payer')}</InlineError>
      </View>
      {!draft.sponsored&&!hasDetails&&<FlatList scrollEnabled={false} data={draft.items} keyExtractor={item=>item.id} renderItem={({item,index})=><ItemEditor item={item} index={index} people={event.people} showFields={false} canRemove={false} onChange={patch=>changeItem(item.id,patch)}/>}/>}
      <View style={t.card}>
        <View ref={anchor('name')} collapsable={false}><Input label="지출 이름" value={draft.name} onChangeText={name => setDraft({ ...draft, name })} placeholder="예: 첫날 저녁 식사" error={fieldError('name') || (submitted && !draft.name.trim() ? '지출 이름을 입력해 주세요.' : '')}/></View>
        <View ref={anchor('category')} collapsable={false}><CategoryPicker value={draft.category} onChange={chooseCategory} error={fieldError('category') || (submitted && !expenseCategory(draft.category).id ? '카테고리를 선택해 주세요.' : '')}/></View>
        <View ref={anchor('date')} collapsable={false} style={t.stack}>
          <CalendarField label="날짜" value={draft.date} onChange={date => setDraft({ ...draft, date })} error={fieldError('date')}/>
          {event.type==='여행'&&!!draft.date&&draft.date<event.start&&<Text style={t.hint}>이 지출은 출발 전 결제로 모아 볼 수 있어요.</Text>}
        </View>
      </View>
      {!draft.sponsored&&<View style={t.stack} ref={anchor('split')} collapsable={false}>
        <Text style={t.title}>분할 방식</Text>
        <Segments options={[{value:'equal',label:'균등'},{value:'direct',label:'금액'},{value:'ratio',label:'비율'},
          ...(segmentSplit?[{value:'segments',label:'구간별 사용 중'}]:[]),
          ...(!segmentSplit && draft.category===alcoholCategoryId?[{value:'alcohol',label:'술값 제외'}]:[])]}
          value={draft.splitMode ?? (ratioSplit?'ratio':showFields?'direct':'equal')}
          onChange={value=>splitActions[value]()}/>
        {segmentSplit && draft.category === alcoholCategoryId && <Action quiet onPress={chooseAlcohol}>술값 제외</Action>}
        <Text style={t.hint}>{splitHint}</Text>
        {foreign&&(segmentSplit||alcoholSplit)&&<Text style={t.hint}>아래 분배 금액은 원화로 입력해 주세요.</Text>}
        <InlineError>{fieldError('split')}</InlineError>
      </View>}
      {!draft.sponsored&&ratioSplit&&<View ref={anchor('ratio')} collapsable={false}><ItemEditor item={firstItem} index={0} people={event.people} showFields={false} canRemove={false} submitted={submitted} onChange={patch=>changeItem(firstItem.id,patch)}/></View>}
      {!draft.sponsored && alcoholSplit && alcoholItem && <View style={t.card}>
        <View ref={anchor('alcoholPeople')} collapsable={false}>
          <Text style={t.label}>함께 나눌 멤버</Text>
          <People people={event.people} selected={firstItem.people} onPress={changeAlcoholMembers}/>
          <InlineError>{alcoholError('alcoholPeople')}</InlineError>
        </View>
        <View ref={anchor('alcoholAmount')} collapsable={false}>
          <Input label="술값 (원)" numeric value={alcoholItem.amount} onChangeText={amount=>changeItem(alcoholItem.id,{amount})} placeholder="총 결제 금액에 포함된 술값" error={alcoholError('alcoholAmount')}/>
        </View>
        <View ref={anchor('alcoholMembers')} collapsable={false}>
          <Text style={t.label}>술을 마시지 않은 멤버</Text>
          <People people={event.people.filter(person=>firstItem.people.includes(person.id))} selected={nonDrinkers}
            onPress={id=>changeItem(alcoholItem.id,{exempt:nonDrinkers.includes(id)?nonDrinkers.filter(member=>member!==id):[...nonDrinkers,id]})}/>
          <InlineError>{alcoholError('alcoholMembers')}</InlineError>
        </View>
      </View>}

      <TouchableOpacity accessibilityRole="switch" accessibilityState={{ checked: !!draft.sponsored }} style={[t.card, draft.sponsored && t.mutedCard]} onPress={() => setDraft({ ...draft, sponsored: !draft.sponsored })}>
        <View style={t.row}>
          <View style={t.grow}>
            <Text style={t.title}>이건 내가 살게</Text>
            <Text style={t.small}>결제자 전액 부담 · 다른 사람에게 청구 없음</Text>
          </View>
          <View style={[t.toggle, draft.sponsored && t.toggleOn]}><View style={t.toggleDot} /></View>
        </View>
      </TouchableOpacity>

      <Help title="이건 내가 살게란?">결제한 멤버이 전액 부담해요. 모임 총지출에는 포함되지만 다른 사람에게 청구하지 않아요.</Help>
      {!draft.sponsored && (
        <>
          <View style={t.stack}>
            {showFields&&!segmentSplit&&<FlatList scrollEnabled={false} data={draft.items} keyExtractor={item=>item.id} renderItem={({item,index})=><ItemEditor item={item} index={index} people={event.people} showFields={true} currency={currency} canRemove={draft.items.length > 1} onChange={patch => changeItem(item.id, patch)} onRemove={() => setDraft({ ...draft, items: draft.items.filter(value => value.id !== item.id) })} />}/>}
          </View>
          {showFields && <Action quiet onPress={addItem}>＋ 메뉴 · 항목 추가</Action>}
          {(round?.segments.length>1||segmentSplit)&&<Options title="고급 분배 설정" open={advancedOpen} onToggle={()=>setAdvancedOpen(!advancedOpen)}><View style={t.page}>
            {attendanceControls}
            <Text style={t.small}>한 영수증 안에서 부담 멤버가 바뀌는 경우에만 구간별로 입력하세요.</Text>
            {segmentSplit?<FlatList scrollEnabled={false} data={draft.items} keyExtractor={item=>item.id} renderItem={({item,index})=><ItemEditor item={item} index={index} people={event.people} showFields={true} segment canRemove={draft.items.length>1} onChange={patch=>changeItem(item.id,patch)} onRemove={()=>setDraft({...draft,items:draft.items.filter(value=>value.id!==item.id)})}/>}/>:<Action quiet onPress={chooseSegments}>구간별로 나누기</Action>}
          </View></Options>}
        </>
      )}

      <View style={t.total}>
        <Text style={t.title}>{foreign&&showFields&&!draft.sponsored?'예상 원화 부담액':(ratioSplit||alcoholSplit)&&!draft.sponsored?'예상 배분 금액':'멤버별 부담액'}</Text>
        {preview.shares
          ? <FlatList scrollEnabled={false} data={event.people.filter(person => preview.shares[person.id] > 0 || (!draft.sponsored && alcoholSplit && nonDrinkers.includes(person.id)))} keyExtractor={person=>person.id} renderItem={({item:person})=><View style={t.row}><Text style={t.subtitle}>{person.name}</Text><AmountText value={preview.shares[person.id]} tone="neutral"/></View>}/>
          : <Text accessibilityLiveRegion="polite" style={t.small}>{!draft.amount?'결제 금액을 입력하면 부담액을 볼 수 있어요.':(ratioSplit||alcoholSplit)?'분배 설정을 입력하면 예상 배분 금액을 볼 수 있어요.':preview.error}</Text>}
        {!draft.sponsored && !showFields && !!preview.shares && <Text style={t.small}>{ratioSplit?'비율 계산 후 남는 원 단위 금액은 소수 잔여가 큰 멤버부터 배분해요.':'균등 분할의 나머지 1원은 멤버 순서대로 나눠요.'}</Text>}
      </View>
      {!onDelete&&<Action quiet onPress={() => notify('영수증 자동 입력은 준비 중이에요.', null, 'info')}>영수증으로 자동 입력 · 준비 중</Action>}
      {onDelete && <Text accessibilityRole="button" style={[t.error, { textAlign: 'center' }]} onPress={onDelete}>이 지출 삭제</Text>}
    </View>
  );
}
