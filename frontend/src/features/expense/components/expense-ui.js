import { colors as designColors, spacing as space, radius as radii, typography as type, layout as measures } from '../../../shared/theme/tokens';
import { InlineError, Help, PersonSelect, Segments } from '../../../shared/components/feedback';
import React, { useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AmountText } from '../../../shared/components/ui';
import { default as CategoryPicker } from './CategoryPicker';
import {useCategories} from '../hooks/CategoryProvider';
import { colors, layout, radius, spacing, typography } from '../../../shared/theme/tokens';
import { colors as c } from '../../../shared/theme/compat';
import { CalendarField } from '../../../shared/components/CalendarField';
import RatioSplitFields from './RatioSplitFields';
import InfoTip from '../../../shared/components/ui/InfoTip';
import { styles, Action, Input, MoneyInput, People } from '../../../shared/components/form-ui';
const { equalRatios, validateRatios } = require('../utils/ratio-split');
const { allocations, itemAllocations } = require('../../settlement/utils/settlement');
const { EXPENSE_NAME_MAX,normalizeExpense, directItemTotal, directItems, hasAlcoholSplit, baseSplitItems, alcoholParticipants, replaceBaseSplitItems, setAlcoholCondition } = require('../utils/expense-draft');
const { expenseItemLabel } = require('../../settlement/utils/settlement-summary');
const { wonDigits, formatWonDigits } = require('../../../shared/utils/won');
const { alcoholCategoryId, expenseCategory } = require('../utils/expense-categories');
const {expenseDateBounds}=require('../utils/expense-dates');
const { isForeignCurrency, parseForeignAmount, formatForeignAmount, foreignMoney, foreignDirectTotal, seedForeignShares, rateDescription } = require('../utils/travel-expenses');
const { currencyInfo } = require('../utils/currencies');
const {displayDate}=require('../../../shared/utils/display-date');
const money = n => `${Number(n || 0).toLocaleString('ko-KR')}원`;
const t={...styles,...StyleSheet.create({
  page:{gap:spacing.lg+spacing.xs},
  card:{...styles.card,padding:spacing.md,gap:spacing.sm},
  paymentCard:{gap:0},
  embeddedItem:{gap:0},
  itemSeparator:{height:spacing.xs,borderBottomWidth:layout.border,borderColor:colors.border,marginBottom:spacing.xs},
  total:{...styles.total,padding:spacing.md,gap:spacing.sm},
  title:{...styles.title,fontSize:typography.size.body},
  detailRow:{flexDirection:'row',alignItems:'center',gap:spacing.sm,minHeight:layout.touch},
  detailName:{flex:1,minWidth:0},
  detailValue:{width:'48%',alignItems:'flex-end',minWidth:0},
  detailAmount:{maxWidth:'100%'},
})};
export function ExpenseDetails({ expense, event }) {
  const categories=useCategories();
  const order=event.people.map(person=>person.id),shares=allocations(expense,order);
  const payer=event.people.find(person=>person.id===expense.payer);
  const items=expense.sponsored?[]:expense.items;
  const row=(person,amount,detail='',original)=> <View key={person.id} style={t.detailRow}>
    <View style={t.detailName}><Text style={t.subtitle}>{person.name}</Text>{!!detail&&<Text style={t.small}>{detail}</Text>}</View>
    <View style={t.detailValue}><AmountText value={amount} formattedValue={money(amount)} tone="neutral" style={t.detailAmount}/>{original!=null&&expense.foreignPayment&&<Text numberOfLines={1} adjustsFontSizeToFit style={t.small}>{foreignMoney({currency:expense.foreignPayment.currency,minorAmount:original})}</Text>}</View>
  </View>;
  return (
    <View style={t.page}>
      <Text style={t.hero} accessibilityRole="header">{expense.name}</Text>
      <Text style={t.tag}>{expenseCategory(expense.category,categories.items,expense.categoryLabel).label}</Text>
      <View style={t.card}>
        <Text style={t.small}>{displayDate(expense.date)}</Text>
        <Text style={t.title}>결제</Text>
        {row(payer,expense.amount)}
        {expense.foreignPayment&&<Text style={t.small}>결제 원금 {foreignMoney(expense.foreignPayment)}</Text>}
        {expense.foreignPayment&&<Text style={t.small}>{rateDescription(expense.foreignPayment)}</Text>}
      </View>
      <View style={t.card}>
        <Text style={t.title}>부담</Text>
        {event.people.filter(person=>shares[person.id]>0).map(person=>row(person,shares[person.id]))}
        {expense.sponsored&&<Text style={t.small}>결제자가 전액 부담해요. 다른 사람에게는 청구하지 않아요.</Text>}
      </View>
      {items.map((item,index)=>({item,index})).filter(({item})=>items.length>1||!!item.name||!!item.foreignShares||item.mode==='ratio').map(({item,index})=>{
        const amounts=itemAllocations(item,order),alcohol=hasAlcoholSplit(expense)&&index===items.length-1;
        return <View key={item.id||index} style={t.card}>
          <View style={t.detailRow}><Text style={[t.title,t.detailName]}>{expenseItemLabel(expense,item,index)}</Text><View style={t.detailValue}><AmountText value={item.amount} formattedValue={money(item.amount)} tone="neutral" style={t.detailAmount}/></View></View>
          {Number.isSafeInteger(item.foreignMinorAmount)&&expense.foreignPayment&&<Text style={t.small}>원금 {foreignMoney({currency:expense.foreignPayment.currency,minorAmount:item.foreignMinorAmount})}</Text>}
          {event.people.filter(person=>Object.hasOwn(amounts,person.id)||!['direct','ratio'].includes(item.mode)&&item.exempt?.includes(person.id)).map(person=>row(person,amounts[person.id]||0,
            !['direct','ratio'].includes(item.mode)&&item.exempt?.includes(person.id)?alcohol?'술값 제외':'비용 제외':item.mode==='ratio'?`${item.ratios[person.id]}% 분담`:'',item.foreignShares?.[person.id]))}
        </View>;
      })}
      <Text style={t.small}>{event.readOnly?'공유 모임의 멤버는 조회만 가능해요. 지출 수정은 총무가 할 수 있어요.':'종료한 일정의 지출은 수정할 수 없어요.'}</Text>
    </View>
  );
}
export function expensePreview(draft, people) {
  let expense;
  try {
    expense = normalizeExpense(draft);
    return { shares: allocations(expense, people.map(person => person.id)), expense };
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

function ItemEditor({ item, index, people, showFields, canRemove, onChange, onRemove, segment=false, menu=false, embedded=false, submitted, currency,ratioControls=true,fields }) {
  const exemptions = item.exempt || [];
  const participants = item.people || [];
  const selected = participants.filter(id => !exemptions.includes(id));
  const direct = item.mode === 'direct';
  const ratio = item.mode === 'ratio';
  const foreign = isForeignCurrency(currency);
  const unit = foreign ? currency : '원';
  const shareKey = foreign ? 'foreignShares' : 'shares';
  const total = direct ? (foreign ? foreignDirectTotal([item],currency) : directItemTotal(item)) : null;
  const togglePerson = id => {
    const next = selected.includes(id) ? participants.filter(value => value !== id) : [...new Set([...participants, id])];
    onChange({ people: next, exempt: exemptions.filter(value => value !== id), ...(ratio ? { ratios: Object.fromEntries(next.map(memberId => [memberId, item.ratios?.[memberId] ?? ''])) } : {}) });
  };
  return (
    <View style={embedded?t.embeddedItem:t.card}>
      {showFields && (
        <>
          {(menu||canRemove) && <View style={t.row}><Text style={t.title}>{menu?'메뉴':'항목'} {index + 1}</Text>{canRemove&&<Text accessibilityRole="button" accessibilityLabel={`${menu?'메뉴':'항목'} ${index+1} 삭제`} style={t.error} onPress={onRemove}>삭제</Text>}</View>}
          {menu?<Input inputRef={node=>{if(fields)fields.current[`menu:${item.id}:name`]=node;}} maxLength={EXPENSE_NAME_MAX} label="메뉴명" value={item.name} onChangeText={name=>onChange({name})} placeholder="예: 김치찌개" error={submitted&&!item.name?.trim()?'메뉴명을 입력해 주세요.':''}/>:<>{(segment||canRemove)&&!!item.name&&<Text style={t.title}>{item.name}</Text>}</>}
          {!direct && <Input inputRef={node=>{if(fields)fields.current[`menu:${item.id}:amount`]=node;}} label={menu?`가격 (${unit})`:segment?`${item.name} 금액 (원)`:'항목 금액 (원)'} numeric={!(menu&&foreign)} inputMode={menu&&foreign&&currencyInfo(currency).digits?'decimal':'numeric'} value={menu&&foreign?item.foreignAmount:item.amount} onChangeText={amount => onChange({ [menu&&foreign?'foreignAmount':'amount']:amount })} placeholder="0" />}
        </>
      )}
      {direct ? (
        <>
          {people.map(person => (
            <Input key={person.id} label={`${person.name} 부담액 (${unit})`} numeric={!foreign} inputMode={foreign&&currencyInfo(currency).digits?'decimal':'numeric'}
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
          {menu?<><Text style={t.label}>이 메뉴를 계산할 멤버</Text><Text style={t.hint}>선택한 멤버끼리 메뉴 가격을 균등하게 나눠요.</Text></>:<InfoTip title="함께 나눌 멤버" label="함께 나눌 멤버 선택 활용 예시" message={'이 지출을 실제로 부담할 멤버만 선택하세요. 선택하지 않은 멤버에게는 이 항목을 청구하지 않아요.\n\n예시 1 · 식사비는 A·B·C 모두 선택하고, 다음 술자리에 C가 빠졌다면 술자리 지출은 A·B만 선택하세요.\n\n예시 2 · B·C만 택시를 탔다면 택시비 지출에서는 B·C만 선택하세요.\n\n지출마다 다르게 선택할 수 있어요. 다른 지출과 모임 멤버 목록은 바뀌지 않아요. 술값만 빼줄 때는 술값 제외 조건을 사용하세요.'}/>}
          <People people={people} selected={selected} onPress={togglePerson} />
          {menu&&submitted&&!selected.length&&<InlineError>계산할 멤버를 한 명 이상 선택해 주세요.</InlineError>}
          {ratio && ratioControls&&<RatioSplitFields item={item} people={people} onChange={onChange} submitted={submitted}/>}
        </>
      )}
    </View>
  );
}

export function ExpenseEditor({ draft, setDraft, event, preview, onDelete, ask, notify, submitted, issue, fields, onAmountChange, totalNotice, currencyControls, foreign, currency, minorAmount }) {
  const categories=useCategories();
  const alcoholSplit = hasAlcoholSplit(draft);
  const alcoholItem = alcoholSplit ? draft.items.at(-1) : null;
  const rawBaseItems=baseSplitItems(draft);
  const alcoholWon=foreign?preview.expense?.items.at(-1)?.amount:alcoholItem?.amount;
  const commonAmount=alcoholSplit&&/^\d+$/.test(String(alcoholWon))&&Number(alcoholWon)<=Number(draft.amount)?String(Number(draft.amount)-Number(alcoholWon)):draft.amount;
  const baseItems=alcoholSplit&&!['segments','menus'].includes(draft.splitMode)&&rawBaseItems.length===1&&rawBaseItems[0].mode!=='direct'
    ? rawBaseItems.map(item=>({...item,amount:commonAmount})):rawBaseItems;
  const firstItem = baseItems[0];
  const nonDrinkers = alcoholItem?.exempt || [];
  const anchor = field => node => { fields.current[field] = node; };
  const fieldError = field => issue?.field===field ? issue.message : '';
  const alcoholError = field => fieldError(field) || (preview.field===field && (submitted || (field==='alcoholAmount' && !!(foreign?alcoholItem?.foreignAmount:alcoholItem?.amount) && Number(draft.amount)>0)) ? preview.error : '');
  const [advancedOpen,setAdvancedOpen]=useState(draft.splitMode==='segments');
  const showFields = baseItems.some(item => item.mode === 'direct');
  const segmentSplit=draft.splitMode==='segments';
  const menuSplit=draft.splitMode==='menus';
  const ratioSplit=firstItem?.mode==='ratio';
  const defaultMembers=()=>event.people.map(person=>person.id);
  const splitHint=menuSplit?'메뉴명과 가격을 입력하고 메뉴마다 계산할 멤버를 선택해 주세요.':segmentSplit?'구간별 금액과 멤버는 고급 분배 설정에서 확인해요.':ratioSplit?'선택한 멤버의 비율 합계를 100%로 맞춰 주세요.':'균등은 선택한 멤버끼리 나누고, 메뉴별 계산은 메뉴마다 부담할 멤버를, 비율은 퍼센트를 정해요.';
  const participants=items=>alcoholParticipants(foreign&&!segmentSplit?items.map(item=>({...item,shares:item.foreignShares})):items);
  const setBaseItems=(items,patch={})=>{
    let next=replaceBaseSplitItems(draft,items,patch);
    if(alcoholSplit){const people=participants(items);next={...next,items:[...items,{...next.items.at(-1),people,exempt:nonDrinkers.filter(id=>people.includes(id))}]};}
    setDraft(next);
  };
  const changeItem = (id, patch) => {
    let items=draft.items.map(item=>item.id===id?{...item,...patch}:item);
    if(alcoholSplit&&id!==alcoholItem.id){
      const people=participants(items.slice(0,-1));
      items=items.map(item=>item.id===alcoholItem.id?{...item,people,exempt:nonDrinkers.filter(member=>people.includes(member))}:item);
    }
    setDraft({...draft,items});
  };
  const updateAmount = amount => {
    onAmountChange?.(amount);
    const followTotal = !alcoholSplit && !segmentSplit && !menuSplit && draft.items.length === 1 && firstItem.mode !== 'direct' && (!firstItem.amount || String(firstItem.amount) === String(draft.amount));
    setDraft({ ...draft, amount, items: followTotal ? [{ ...firstItem, amount }] : draft.items });
  };
  const hasDetails = showFields||segmentSplit||ratioSplit||menuSplit;
  const currentMembers = () => {
    const included = showFields
      ? baseItems.flatMap(item => Object.entries((foreign&&!segmentSplit?item.foreignShares:item.shares) || {}).filter(([, value]) => String(value).trim() !== '').map(([id]) => id))
      : baseItems.flatMap(item => (item.people || []).filter(id => !(item.exempt || []).includes(id)));
    return event.people.map(person => person.id).filter(id => included.includes(id));
  };
  const chooseDirect = () => {
    if (showFields&&!segmentSplit) return;
    if(ratioSplit){try{validateRatios(firstItem.ratios,firstItem.people,event.people.map(person=>person.id));}catch(error){return notify('비율을 확인해 주세요',error.message);}}
    const direct = directItems(baseItems,event.people.map(person => person.id)).map(item=>{
      if(!segmentSplit)return item;
      const {foreignShares,...value}=item;return value;
    });
    const commonMinor=alcoholSplit?minorAmount-(parseForeignAmount(alcoholItem.foreignAmount,currency)??0):minorAmount;
    setBaseItems(foreign?seedForeignShares(direct,currency,commonMinor):direct,{splitMode:undefined});
  };
  const chooseRatio = () => {
    if(ratioSplit&&!segmentSplit)return;
    const convert=()=>{
      const selected=currentMembers(),members=selected.length?selected:defaultMembers();
      setBaseItems([{...newItem(members),amount:commonAmount,mode:'ratio',ratios:equalRatios(members)}],{splitMode:undefined});
    };
    if(showFields||segmentSplit||menuSplit)ask('비율로 나눌까요?','공동 비용의 분배 항목을 하나로 합치고 현재 멤버의 균등 비율로 시작해요. 술값 제외 설정은 유지해요.',convert);
    else convert();
  };
  const chooseMenus = () => {
    if(menuSplit)return;
    const convert=()=>{
      const selected=currentMembers(),members=selected.length?selected:defaultMembers();
      const commonMinor=alcoholSplit?minorAmount-(parseForeignAmount(alcoholItem.foreignAmount,currency)??0):minorAmount;
      setBaseItems([{...newItem(members),amount:commonAmount,...(foreign?{foreignAmount:Number.isSafeInteger(commonMinor)&&commonMinor>0?formatForeignAmount(currency,commonMinor,false):''}:{})}],{splitMode:'menus'});
    };
    if(hasDetails)ask('메뉴별 계산으로 바꿀까요?','기존 분배 항목을 하나로 합쳐요. 메뉴명과 가격, 메뉴마다 계산할 멤버를 다시 확인해 주세요.',convert);
    else convert();
  };
  const withoutAlcohol = category => {
    let next={...setAlcoholCondition(foreign&&!menuSplit&&preview.expense?preview.expense:draft,false),category};
    if(foreign&&showFields&&!segmentSplit)next={...next,items:seedForeignShares(next.items.map(({foreignShares,...item})=>item),currency,minorAmount)};
    return next;
  };
  const chooseSimple = () => {
    if (!hasDetails) return;
    ask('균등으로 다시 나눌까요?', '공동 비용의 멤버별 금액을 초기화하고 선택한 멤버끼리 균등하게 나눠요. 술값 제외 설정은 유지해요.', () => {
      const selected=currentMembers();
      setBaseItems([{ ...newItem(selected.length?selected:defaultMembers()), amount:commonAmount }],{splitMode:undefined});
    });
  };
  const chooseCategory = category => {
    const categoryLabel=expenseCategory(category,categories.items).label;
    if (alcoholSplit && category !== alcoholCategoryId) {
      return ask('카테고리를 바꿀까요?', '술값 제외 옵션을 해제해요. 기존 공동 비용의 분할 방식은 유지하며, 금액을 직접 입력했다면 부담액 합계를 다시 확인해 주세요.', () => setDraft({...withoutAlcohol(category),categoryLabel}));
    }
    setDraft({ ...draft, category,categoryLabel });
  };
  const chooseAlcohol = () => {
    if (alcoholSplit) return setDraft(withoutAlcohol(draft.category));
    if(foreign&&showFields&&!preview.expense)return notify('부담액을 확인해 주세요',preview.error||'외화 부담액과 환율을 먼저 확인해 주세요.');
    const next=setAlcoholCondition(draft,true,{...newItem([]),...(foreign?{foreignAmount:''}:{})});
    next.items[next.items.length-1].people=participants(baseItems);
    setDraft(next);
  };
  const splitActions = { equal: chooseSimple, menus:chooseMenus, direct: chooseDirect, ratio: chooseRatio, segments: () => setAdvancedOpen(true) };

  return (
    <View style={t.page} ref={anchor('root')} collapsable={false}>
      <View style={[t.card,t.paymentCard]}>
        <View ref={anchor('amount')} collapsable={false}>
          {currencyControls}
          {!foreign && <MoneyInput large label="총 결제 금액 (원)" value={draft.amount} onChangeText={updateAmount} placeholder="0"
            inputRef={anchor('amountInput')}
            error={fieldError('amount') || (submitted && (!Number.isSafeInteger(Number(draft.amount)) || Number(draft.amount)<=0) ? '총 결제 금액을 0원보다 큰 정수로 입력해 주세요.' : '')}/>}
          {totalNotice}
        </View>
        <View ref={anchor('payer')} collapsable={false}>
          <PersonSelect compact people={event.people} value={draft.payer} onChange={payer=>setDraft({...draft,payer})}/>
          <InlineError>{fieldError('payer')}</InlineError>
        </View>
        {!draft.sponsored&&<View ref={anchor('split')} collapsable={false}>
          <Text style={t.title}>분할 방식</Text>
          <Segments options={[{value:'equal',label:'균등'},{value:'menus',label:'메뉴별 계산'},{value:'ratio',label:'비율'},
            ...(showFields&&!segmentSplit?[{value:'direct',label:'기존 금액 입력'}]:[]),
            ...(segmentSplit?[{value:'segments',label:'구간별 사용 중'}]:[])]}
            value={menuSplit?'menus':segmentSplit?'segments':ratioSplit?'ratio':showFields?'direct':'equal'}
            onChange={value=>splitActions[value]()}/>
          {segmentSplit&&<Text style={t.hint}>{splitHint}</Text>}
          {foreign&&segmentSplit&&<Text style={t.hint}>기존 구간별 금액은 원화예요. 현지 통화로 입력하려면 메뉴별 계산으로 바꾸고 메뉴 가격과 멤버를 확인해 주세요.</Text>}
          {alcoholSplit&&<Text style={t.hint}>선택한 분할 방식은 술값을 제외한 공동 비용에 적용돼요. 술값은 마신 멤버끼리 균등하게 추가 부담해요.</Text>}
          <InlineError>{fieldError('split')}</InlineError>
          {!showFields&&!segmentSplit&&!menuSplit&&<View><ItemEditor embedded item={firstItem} index={0} people={event.people} showFields={false} canRemove={false} submitted={submitted} ratioControls={false} onChange={patch=>changeItem(firstItem.id,patch)}/></View>}
          {ratioSplit&&<View ref={anchor('ratio')} collapsable={false}><RatioSplitFields inputRef={anchor('ratioInput')} item={firstItem} people={event.people} submitted={submitted} onChange={patch=>changeItem(firstItem.id,patch)}/></View>}
          {showFields&&!segmentSplit&&<FlatList scrollEnabled={false} data={baseItems} ItemSeparatorComponent={()=> <View style={t.itemSeparator}/>} keyExtractor={item=>item.id} renderItem={({item,index})=><ItemEditor embedded item={item} index={index} people={event.people} showFields currency={currency} canRemove={baseItems.length>1} onChange={patch=>changeItem(item.id,patch)} onRemove={()=>setBaseItems(baseItems.filter(value=>value.id!==item.id))}/>}/>}
          {segmentSplit&&<Options title="기존 항목별 부담 설정" open={advancedOpen} onToggle={()=>setAdvancedOpen(!advancedOpen)}>
            <Text style={t.small}>이전에 저장한 항목과 부담 멤버예요. 항목별로 수정할 수 있으며, 균등·메뉴별 계산·비율로 바꾸기 전까지 기존 분배를 유지해요.</Text>
            <FlatList scrollEnabled={false} data={baseItems} ItemSeparatorComponent={()=> <View style={t.itemSeparator}/>} keyExtractor={item=>item.id} renderItem={({item,index})=><ItemEditor embedded item={item} index={index} people={event.people} showFields segment canRemove={baseItems.length>1} onChange={patch=>changeItem(item.id,patch)} onRemove={()=>setBaseItems(baseItems.filter(value=>value.id!==item.id))}/>}/>
          </Options>}
          {menuSplit&&<>
            <FlatList scrollEnabled={false} data={baseItems} ItemSeparatorComponent={()=> <View style={t.itemSeparator}/>} keyExtractor={item=>item.id} renderItem={({item,index})=><ItemEditor fields={fields} embedded item={item} index={index} people={event.people} showFields menu submitted={submitted} currency={currency} canRemove={baseItems.length>1} onChange={patch=>changeItem(item.id,patch)} onRemove={()=>setBaseItems(baseItems.filter(value=>value.id!==item.id))}/>}/>
            <Action quiet onPress={()=>setBaseItems([...baseItems,{...newItem([]),...(foreign?{foreignAmount:''}:{})}])}>메뉴 추가</Action>
          </>}
        </View>}
      </View>
      <View style={t.card}>
        <View ref={anchor('name')} collapsable={false}><Input inputRef={anchor('nameInput')} maxLength={EXPENSE_NAME_MAX} label="지출 이름" value={draft.name} onChangeText={name => setDraft({ ...draft, name })} placeholder="예: 첫날 저녁 식사" error={fieldError('name') || (submitted && !draft.name.trim() ? '지출 이름을 입력해 주세요.' : '')}/></View>
        <View ref={anchor('category')} collapsable={false}><CategoryPicker value={draft.category} snapshotLabel={draft.categoryLabel} onChange={chooseCategory} error={fieldError('category') || (submitted && !expenseCategory(draft.category,categories.items,draft.categoryLabel).id ? '카테고리를 선택해 주세요.' : '')}/></View>
        {event.type==='여행'&&<View ref={anchor('date')} collapsable={false} style={t.stack}>
          <CalendarField label="날짜" value={draft.date} {...expenseDateBounds(event)} onChange={date => setDraft({ ...draft, date })} error={fieldError('date')}/>
        </View>}
      </View>
      {!draft.sponsored&&draft.category===alcoholCategoryId&&<View style={[t.card,alcoholSplit&&{borderColor:colors.primary}]}>
      <TouchableOpacity accessibilityRole="switch" accessibilityLabel="술값 제외 추가 조건" accessibilityState={{checked:alcoholSplit,expanded:alcoholSplit}} onPress={chooseAlcohol}>
        <View style={t.row}><View style={t.grow}><Text style={t.title}>술값 제외</Text><Text style={t.small}>분할 방식에 추가하는 조건 · 술값만 따로 나누기</Text></View>
          <View style={[t.toggle,alcoholSplit&&t.toggleOn]}><View style={t.toggleDot}/></View>
        </View>
      </TouchableOpacity>
      {alcoholSplit && alcoholItem && <View style={t.stack}>
        <View ref={anchor('alcoholPeople')} collapsable={false}>
          <Text style={t.hint}>공동 비용은 위에서 선택한 방식으로 나누고, 술값은 아래에서 제외한 멤버를 빼고 균등하게 나눠요.</Text>
          {showFields&&<Text style={t.hint}>멤버별 금액에는 술값을 제외한 공동 비용 부담액을 입력해 주세요.</Text>}
          <InlineError>{alcoholError('alcoholPeople')}</InlineError>
        </View>
        <View ref={anchor('alcoholAmount')} collapsable={false}>
          <Input inputRef={anchor('alcoholAmountInput')} label={`술값 (${foreign?currency:'원'})`} numeric={!foreign} inputMode={foreign&&currencyInfo(currency).digits?'decimal':'numeric'} value={foreign?alcoholItem.foreignAmount:alcoholItem.amount} onChangeText={amount=>changeItem(alcoholItem.id,{[foreign?'foreignAmount':'amount']:amount})} placeholder="총 결제 금액에 포함된 술값" error={alcoholError('alcoholAmount')}/>
        </View>
        <View ref={anchor('alcoholMembers')} collapsable={false}>
          <Text style={t.label}>술을 마시지 않은 멤버</Text>
          <People people={event.people.filter(person=>participants(baseItems).includes(person.id))} selected={nonDrinkers}
            onPress={id=>changeItem(alcoholItem.id,{exempt:nonDrinkers.includes(id)?nonDrinkers.filter(member=>member!==id):[...nonDrinkers,id]})}/>
          <InlineError>{alcoholError('alcoholMembers')}</InlineError>
        </View>
      </View>}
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
      <Help title="이건 내가 살게란?">결제한 멤버가 전액 부담해요. 모임 총지출에는 포함되지만 다른 사람에게 청구하지 않아요.</Help>

      <View style={t.total}>
        <Text style={t.title}>{foreign&&showFields&&!draft.sponsored?'예상 원화 부담액':(ratioSplit||alcoholSplit)&&!draft.sponsored?'예상 배분 금액':'멤버별 부담액'}</Text>
        {preview.shares
          ? <FlatList scrollEnabled={false} data={event.people.filter(person => preview.shares[person.id] > 0 || (!draft.sponsored && alcoholSplit && nonDrinkers.includes(person.id)))} keyExtractor={person=>person.id} renderItem={({item:person})=><View style={t.row}><Text style={t.subtitle}>{person.name}</Text><AmountText value={preview.shares[person.id]} tone="neutral"/></View>}/>
          : <Text accessibilityLiveRegion="polite" style={t.small}>{!draft.amount?'결제 금액을 입력하면 부담액을 볼 수 있어요.':(ratioSplit||alcoholSplit)?'분배 설정을 입력하면 예상 배분 금액을 볼 수 있어요.':preview.error}</Text>}
        {!draft.sponsored && !showFields && !!preview.shares && <Text style={t.small}>{ratioSplit?'비율 계산 후 남는 원 단위 금액은 소수 잔여가 큰 멤버부터 배분해요.':'균등 분할의 나머지 1원은 멤버 순서대로 나눠요.'}</Text>}
      </View>
      {onDelete && <Text accessibilityRole="button" style={[t.error, { textAlign: 'center' }]} onPress={onDelete}>이 지출 삭제</Text>}
    </View>
  );
}

