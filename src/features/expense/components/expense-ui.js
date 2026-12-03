import { colors as designColors, spacing as space, radius as radii, typography as type, layout as measures } from '../../../shared/theme/tokens';
import { InlineError, Help, PersonSelect, Segments } from '../../../shared/components/feedback';
import React, { useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AmountText, AvatarStack, Button as AppButton } from '../../../shared/components/ui';
import { default as CategoryPicker } from './CategoryPicker';
import { colors, layout, radius, spacing, typography } from '../../../shared/theme/tokens';
import { colors as c } from '../../../shared/theme/compat';
import { CalendarField } from '../../../shared/components/CalendarField';
import RatioSplitFields from './RatioSplitFields';
import { styles, Action, Input, MoneyInput, People } from '../../../shared/components/form-ui';
const { equalRatios } = require('../utils/ratio-split');
const { allocations } = require('../../settlement/utils/settlement');
const { normalizeExpense, directItemTotal, directItems } = require('../utils/expense-draft');
const { activeParticipantIds } = require('../../group/utils/event-draft');
const {getRound,expenseMemberIds,segmentItems}=require('../../group/utils/rounds');
const { describeExpense, expenseItemLabel } = require('../../settlement/utils/settlement-summary');
const { wonDigits, formatWonDigits } = require('../../../shared/utils/won');
const { alcoholCategoryId, expenseCategory } = require('../utils/expense-categories');
const { isForeignCurrency, foreignMoney, foreignDirectTotal, seedForeignShares } = require('../utils/travel-expenses');
const money = n => `${Number(n || 0).toLocaleString('ko-KR')}원`;
const t=styles;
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

