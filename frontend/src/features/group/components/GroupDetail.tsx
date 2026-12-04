import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import RoundControls from './RoundControls';
import GroupMembers from './GroupMembers';
import { Banner, Loading } from '../../../shared/components/feedback';
import { useToast } from '../../../shared/components/ui/ToastProvider';
import { today } from '../../../shared/utils/workspace';
import { AmountText, Avatar, AvatarStack, Button, EmptyState } from '../../../shared/components/ui';
import { default as BalanceSummaryCard } from '../../settlement/components/BalanceSummaryCard';
import { default as ExpenseRow } from '../../expense/components/ExpenseRow';
import { colors, layout, radius, spacing, textStyles, typography } from '../../../shared/theme/tokens';
const {settle,transferAmounts}=require('../../settlement/utils/settlement');
const {canEditGroup}=require('../utils/shared-groups');
const {canDeleteEmptyGroup}=require('../utils/group-actions');
const {travelExpenseSections,isForeignCurrency,travelDisplayCurrencies,travelDisplayRate,travelAmountDisplay,manualTravelRate}=require('../../expense/utils/travel-expenses');
const {loadTravelRate,travelRateProvider}=require('../../expense/api/travel-rates');
const {currencyInfo}=require('../../expense/utils/currencies');
const {travelLabel}=require('../utils/travel-settings');
const {validDateKey}=require('../../../shared/utils/calendar-dates');

export default function GroupDetail({event,onAdd,onOpenExpense,onDeleteExpense,onDeleteGroup,onFinalize,onFinish,onResult,onSaveRound,onDeleteRound,onMemberChange,finishing=false,mutating=false,finishError='',refreshError='',onRefresh}:any) {
  const showToast=useToast();
  const [perspective,setPerspective]=useState(event.sharing?.memberId||event.people[0]?.id);
  const [pickedCurrency,setPickedCurrency]=useState('KRW');
  const [rateAttempt,setRateAttempt]=useState(0);
  const [rateResult,setRateResult]=useState<{key:string;rate?:string;rateDate?:string;error?:boolean}|null>(null);
  const editable=canEditGroup(event);
  const travel=event.type==='여행';
  const currencies:string[]=travelDisplayCurrencies(event);
  const currency=currencies.includes(pickedCurrency)?pickedCurrency:'KRW';
  const showCurrencySwitch=currencies.length>1;
  const foreign=isForeignCurrency(currency);
  const displayRate=foreign?travelDisplayRate(event.expenses,currency):null;
  const dateLimit=today();
  const queryDate=foreign&&!displayRate&&event.expenses.length ? event.expenses.reduce((latest:string,expense:any)=>
    validDateKey(expense.date)&&expense.date<=dateLimit&&expense.date>latest?expense.date:latest,'') || dateLimit : '';
  const rateKey=queryDate?`${event.id}:${currency}:${queryDate}:${rateAttempt}`:'';
  const lookup=rateKey&&rateResult?.key===rateKey?rateResult:null;
  const manualRate=manualTravelRate(event,currency,queryDate||dateLimit);
  const display=travel?travelAmountDisplay(currency,displayRate,manualRate?.rate||lookup?.rate):null;

  useEffect(()=>{
    if(!rateKey||manualRate)return;
    let active=true;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),10000);
    loadTravelRate(currency,queryDate,{signal:controller.signal,provider:travelRateProvider(event)})
      .then((quote:{rate:string;rateDate:string})=>{if(active)setRateResult({key:rateKey,rate:quote.rate,rateDate:quote.rateDate});})
      .catch(()=>{if(active){setRateResult({key:rateKey,error:true});showToast('표시 통화의 환율을 불러오지 못했어요.','error');}})
      .finally(()=>clearTimeout(timeout));
    return ()=>{active=false;clearTimeout(timeout);controller.abort();};
  },[rateKey,currency,queryDate,showToast,event.travelType,event.travelRateMode,event.travelManualRate]);
  const [selection,setSelection]=useState<string|null>(null);
  const selected=selection==='all'||event.rounds?.some((value:any)=>value.id===selection)?selection:travel?'all':event.activeRoundId||'all';
  const round=event.rounds?.find((value:any)=>value.id===selected);
  const visibleExpenses=round?event.expenses.filter((expense:any)=>expense.roundId===round.id):event.expenses;
  const add=()=>onAdd(round?.id||event.activeRoundId);
  const person=event.people.find((value:any)=>value.id===perspective)||event.people[0];
  const result=settle(event.people,event.expenses,event.payments);
  const balance=result.totals[person?.id]?.balance||0;
  const {receivable,payable}=transferAmounts(result.transfers,person?.id);
  const visibleTotal=visibleExpenses.reduce((sum:number,expense:any)=>sum+expense.amount,0);
  const byMonth=travel?{}:visibleExpenses.reduce((months:any,expense:any)=>{(months[expense.date.slice(0,7)]||=[]).push(expense);return months;},{});
  const sections=travel?travelExpenseSections(event,visibleExpenses):event.rounds?.length&&!round?event.rounds.map((value:any)=>({title:value.name,data:visibleExpenses.filter((expense:any)=>expense.roundId===value.id)})).filter((section:any)=>section.data.length):Object.keys(byMonth).sort().reverse().map(month=>({title:`${month.slice(0,4)}년 ${Number(month.slice(5))}월`,data:[...byMonth[month]].sort((a:any,b:any)=>b.date.localeCompare(a.date))}));
  return <SectionList sections={sections} keyExtractor={expense=>expense.id} stickySectionHeadersEnabled={false} contentContainerStyle={s.content}
    ListHeaderComponent={<View style={s.header}>
      <Banner message={finishError} onRetry={finishing||event.closed?undefined:onFinish}/>
      <Banner message={refreshError} onRetry={finishing?undefined:onRefresh}/>
      <View style={{gap:spacing.md}}>
        <View style={s.top}>
          <View style={s.grow}><Text style={s.caption}>{travelLabel(event)} · {event.start.replaceAll('-','.')}{travel&&event.end&&event.end!==event.start?` ~ ${event.end.replaceAll('-','.')}`:''} · {event.settlementFinalized?'정산 완료':event.closed?'종료':'진행 중'}</Text><Text style={s.title}>{event.name}</Text></View>
          {showCurrencySwitch?<View accessibilityRole="radiogroup" accessibilityLabel="여행 상세 표시 통화" style={switchStyles.container}>
            {currencies.map(value=>{
              const checked=value===currency;
              return <Pressable key={value} accessibilityRole="radio" accessibilityState={{checked}}
                accessibilityLabel={`${currencyInfo(value).label}로 표시`}
                onPress={()=>setPickedCurrency(value)} style={[switchStyles.button,checked&&switchStyles.selected]}>
                <Text style={[switchStyles.symbol,checked&&switchStyles.selectedSymbol]}>{currencyInfo(value).symbol.trim()}</Text>
              </Pressable>;
            })}
          </View>:event.people.length<=4&&<AvatarStack people={event.people}/>}
        </View>
        {(showCurrencySwitch||event.people.length>4)&&<AvatarStack people={event.people}/>}
      </View>
      {foreign&&displayRate&&<Text style={s.caption}>잔액과 받을 돈·줄 돈은 여행의 평균 환율로 환산한 참고 금액이에요.</Text>}
      {!!rateKey&&!manualRate&&!lookup&&<Loading variant="line" label="표시 통화의 환율을 불러오고 있어요"/>}
      {lookup?.error&&<Banner message="표시 통화의 환율을 불러오지 못했어요." onRetry={()=>setRateAttempt(current=>current+1)}/>}
      {!!lookup?.rateDate&&<Text style={s.caption}>{lookup.rateDate} 기준 환율로 환산해 보여요.</Text>}
      <BalanceSummaryCard balance={balance} receivable={receivable} payable={payable} formatValue={display?.format} caption={`${person?.name||'멤버'} 기준 · 모임 전체 잔액`} onSettle={onResult} actionLabel={event.closed ? '최종 정산' : undefined}/>
      <View style={s.perspective}><Text style={s.label}>누구 기준으로 볼까요?</Text><FlatList horizontal data={event.people} keyExtractor={item=>item.id} showsHorizontalScrollIndicator={false} contentContainerStyle={s.people} renderItem={({item})=><Pressable accessibilityRole="radio" accessibilityLabel={`${item.name} 기준`} accessibilityState={{checked:person?.id===item.id}} onPress={()=>setPerspective(item.id)} style={[s.person,person?.id===item.id&&s.selected]}><Avatar name={item.name} size={layout.avatarSmall}/><Text style={s.label}>{item.name}</Text></Pressable>}/></View>
      <RoundControls event={event} selected={selected} onSelect={setSelection} onSave={onSaveRound} onDelete={onDeleteRound}/>
      <GroupMembers event={event} onChange={onMemberChange}/>
      <Text style={s.label}>{travel?'여행 경비':'지출 내역'}</Text>
      <View style={s.top}><Text style={[s.caption,s.grow]}>{round?`${round.name} · `:''}총 {visibleExpenses.length}건</Text><AmountText value={visibleTotal} formattedValue={display?.total(visibleExpenses)} tone="neutral"/></View>
    </View>}
    renderSectionHeader={({section})=>{
      if(!display)return <Text style={s.month}>{section.title}</Text>;
      return <View style={[s.month,s.travelSection]}>
        <View style={s.top}><Text accessibilityRole="header" style={[s.label,s.grow]}>{section.title}</Text><Text style={s.label}>{display.total(section.data)}</Text></View>
      </View>;
    }}
    renderItem={({item})=><ExpenseRow expense={item} event={event} personId={person?.id} display={display} disabled={mutating} onPress={()=>onOpenExpense(item)} onLongPress={editable&&!event.closed&&!mutating?()=>onDeleteExpense(item):undefined}/>}
    ListEmptyComponent={<EmptyState title="아직 기록한 지출이 없어요" message={!editable?'총무가 기록한 지출이 여기에 표시돼요.':event.closed?'기록된 지출 없이 종료된 모임이에요.':'첫 지출을 기록하면 사람별 잔액을 확인할 수 있어요.'} action="첫 지출 추가" onAction={event.closed||!editable?undefined:add}/>}
    ListFooterComponent={editable?<View style={s.footer}>
      {!event.closed&&<>{visibleExpenses.length>0&&<Button disabled={mutating} onPress={add} icon={<Ionicons name="add-outline" size={layout.icon} color={colors.onPrimary}/>}>지출 추가</Button>}<Button variant="ghost" disabled={mutating&&!finishing} busy={finishing} onPress={onFinish}>{finishing?'종료 저장 중…':event.type==='여행'?'여행 끝내기':'모임 끝내기'}</Button><Text style={s.caption}>일정을 끝내면 지난 모임에서 정산 내역을 확인할 수 있어요.</Text></>}
      {event.closed&&!event.settlementFinalized&&result.transfers.length===0&&<Button disabled={mutating} onPress={onFinalize}>정산 완료</Button>}
      {canDeleteEmptyGroup(event)&&<Button variant="ghost" disabled={mutating} onPress={onDeleteGroup}>모임 삭제</Button>}
    </View>:undefined}
  />;
}
const switchStyles=StyleSheet.create({
  container:{flexDirection:'row',padding:spacing.xs,gap:spacing.xs,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.full,backgroundColor:colors.surface},
  button:{width:layout.touch,height:layout.touch,justifyContent:'center',alignItems:'center',borderRadius:radius.full},
  selected:{backgroundColor:colors.primarySoft,borderWidth:layout.border,borderColor:colors.primary},
  symbol:{...textStyles.label,color:colors.textSecondary},
  selectedSymbol:{color:colors.onPrimary},
});
const s=StyleSheet.create({content:{padding:spacing.xl,paddingBottom:spacing.xxl,maxWidth:layout.content,width:'100%',alignSelf:'center'},header:{gap:spacing.xl,marginBottom:spacing.lg},top:{flexDirection:'row',alignItems:'center',gap:spacing.md},grow:{flex:1,minWidth:0,gap:spacing.sm},title:{...textStyles.title,marginTop:spacing.sm},caption:{...textStyles.secondary},label:{...textStyles.label},perspective:{gap:spacing.md},people:{gap:spacing.sm},person:{padding:spacing.sm,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.full,flexDirection:'row',alignItems:'center',gap:spacing.sm},selected:{borderColor:colors.primary,backgroundColor:colors.primarySoft},closed:{gap:spacing.md},month:{fontFamily:typography.semibold,fontSize:typography.size.small,color:colors.textSecondary,backgroundColor:colors.surface,paddingHorizontal:spacing.md,paddingVertical:spacing.sm,borderRadius:radius.button,marginTop:spacing.lg},travelSection:{gap:spacing.xs,paddingVertical:spacing.md},footer:{gap:spacing.md,marginTop:spacing.xl}});
