import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Text } from 'react-native';
import BackButton from '../../shared/components/ui/BackButton';
import ConfirmationProvider from '../../shared/components/ui/ConfirmationProvider';
import { Link, Stack, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { Action } from '../../shared/components/form-ui';
import { ExpenseEditor, expensePreview } from '../../features/expense/components/expense-ui';
import { Banner } from '../../shared/components/feedback';
import TravelExpenseCurrency from '../../features/expense/components/TravelExpenseCurrency';
import { useAccount, useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import Screen, { Missing } from '../../features/account/components/Screen';
import { today, uid, validDate, won } from '../../shared/utils/workspace';
import { s } from '../../shared/components/workspace-ui';
const {createConfirmationStore}=require('../../shared/utils/confirmation-store');
const { LARGE_EXPENSE_WON,directItems, baseSplitItems, splitExpenseTotal:directExpenseTotal, syncSplitTotal:syncDirectTotal, normalizeExpense, validateExpenseDraft, expenseError, hasAlcoholSplit, migrateAlcoholDraft, createExpenseDraft } = require('../../features/expense/utils/expense-draft');
const {seedForeignAlcoholDraft,foreignAlcoholTotal,foreignAlcoholDraft}=require('../../features/expense/utils/foreign-alcohol');
const {getRound,validateExpenseRound}=require('../../features/group/utils/rounds');
const {validateExpenseDate}=require('../../features/expense/utils/expense-dates');
const { allocations } = require('../../features/settlement/utils/settlement');
const {canEditGroup}=require('../../features/group/utils/shared-groups');
const {removeExpense}=require('../../features/group/utils/group-actions');
const { travelCurrencyOf, isForeignCurrency, parseForeignAmount, formatForeignAmount, foreignMoney, convertToWon,
  savedTravelRate, manualTravelRate, previousRateDate, applyTravelTotal, foreignDirectTotal, seedForeignShares, foreignDirectItems, seedForeignMenuDraft, foreignMenuTotal, foreignMenuDraft } = require('../../features/expense/utils/travel-expenses');
const { loadTravelRate, travelRateProvider } = require('../../features/expense/api/travel-rates');
const { currencyInfo } = require('../../features/expense/utils/currencies');

export default function ExpenseScreen() {
  useAccountRefreshBlock();
  const {groupId,expenseId,roundId}=useLocalSearchParams();
  const {db}=useAccount();
  const router=useRouter();
  const [savedGroup,setSavedGroup]=useState(null);
  useEffect(()=>{if(savedGroup)router.dismissTo({pathname:'/group/[id]',params:{id:savedGroup}});},[savedGroup,router]);
  const close=()=>router.canGoBack()?router.back():router.replace('/');
  const header=<Stack.Screen options={{headerLeft:()=> <BackButton onPress={close}/>}}/>;
  if(!groupId)return <Screen>{header}<Text style={s.title}>어느 모임의 지출인가요?</Text>{db.events.filter(event=>!event.closed&&canEditGroup(event)).map(event=><Link key={event.id} href={{pathname:'/expense/new',params:{groupId:event.id}}} replace style={s.link}>{event.name} ›</Link>)}{!db.events.some(event=>!event.closed&&canEditGroup(event))&&<><Text style={s.sub}>내가 총무인 진행 중 모임이 없어요. 공유 모임의 멤버는 조회만 할 수 있어요.</Text><Link href="/group/new" replace style={s.link}>새 모임 만들기</Link></>}</Screen>;
  const event=db.events.find(value=>value.id===groupId);
  const expense=event?.expenses.find(value=>value.id===expenseId);
  if(!event||event.closed||!canEditGroup(event)|| (expenseId&&!expense))return <Screen>{header}<Missing message="지출 입력·수정은 내가 총무인 진행 중 모임에서만 할 수 있어요."/></Screen>;
  if(roundId&&!getRound(event,roundId))return <Missing message="이 모임의 일정을 찾을 수 없어요."/>;
  return <ExpenseForm key={`${event.id}:${expenseId||'new'}:${roundId||''}`} event={event} expense={expense} roundId={roundId} onSaved={()=>setSavedGroup(event.id)}/>;
}

function ExpenseForm({event,expense,roundId,onSaved}) {
  const router=useRouter();
  const {commitEvent,setToast}=useAccount();
  // Present confirmations from inside this native modal, rather than behind it at the app root.
  const [confirmation]=useState(createConfirmationStore);
  const confirm=confirmation.request;
  const travel=event.type==='여행';
  const currency=travelCurrencyOf(event,expense);
  const foreign=isForeignCurrency(currency);
  const order=event.people.map(person=>person.id);
  const [storedDraft,setDraftState]=useState(()=>{
    let next=createExpenseDraft(event,expense,{id:uid(),itemId:uid(),date:today(),roundId});
    if(next.game) {
      const {game,...expenseData}=next;
      next={...expenseData,items:next.items.map(item=>({...item,name:''}))};
    }
    next=migrateAlcoholDraft(next);
    if(!next.sponsored&&!hasAlcoholSplit(next)&&!['segments','menus'].includes(next.splitMode)&&!next.items.some(item=>item.mode==='ratio')&&(next.items.length>1||next.items.some(item=>item.name||item.mode==='direct')))next={...next,items:directItems(next.items,order)};
    if(foreign&&next.splitMode==='menus')next=seedForeignMenuDraft(next,currency);
    else if(foreign&&hasAlcoholSplit(next))next=seedForeignAlcoholDraft(next,currency,expense?.foreignPayment?.minorAmount);
    else if(foreign&&next.items.some(item=>item.mode==='direct'))next={...next,items:seedForeignShares(next.items,currency,expense?.foreignPayment?.minorAmount)};
    return next;
  });
  const [foreignAmount,setForeignAmount]=useState(()=>foreign&&Number.isSafeInteger(expense?.foreignPayment?.minorAmount)
    ? formatForeignAmount(currency,expense.foreignPayment.minorAmount,false) : '');
  const [rateAttempt,setRateAttempt]=useState(0);
  const [rateResponse,setRateResponse]=useState(null);
  const date=storedDraft.date;
  const storedRate=useMemo(()=>{
    if(!foreign)return null;
    const saved=savedTravelRate(event.expenses,expense,currency,date);
    return saved&&(expense?.date===date||saved.source==='manual'||saved.rateDate<date) ? saved : manualTravelRate(event,currency,date);
  },
    [foreign,event.expenses,expense,currency,date,event.travelRateMode,event.travelCurrency,event.travelManualRate]);
  const futureDate=validDate(date)&&date>today();
  const rateDate=previousRateDate(date);
  const requestKey=foreign&&!storedRate&&validDate(date)&&!futureDate ? `${currency}:${date}:${rateAttempt}` : '';
  const response=rateResponse?.key===requestKey ? rateResponse : null;
  const quote=storedRate||response?.quote;
  const baseItems=baseSplitItems(storedDraft);
  const menuSplit=storedDraft.splitMode==='menus';
  const foreignMenus=foreign&&!storedDraft.sponsored&&menuSplit;
  const foreignDirect=foreign&&!storedDraft.sponsored&&storedDraft.splitMode!=='segments'&&baseItems.length>0&&baseItems.every(item=>item.mode==='direct');
  const minorSum=foreignMenus?foreignMenuTotal(storedDraft,currency):foreignDirect?(hasAlcoholSplit(storedDraft)?foreignAlcoholTotal(storedDraft,currency):foreignDirectTotal(baseItems,currency)):null;
  const enteredForeignAmount=foreignAmount.trim()||!(minorSum>0) ? foreignAmount : formatForeignAmount(currency,minorSum,false);
  const minorAmount=parseForeignAmount(enteredForeignAmount,currency);
  const converted=quote ? convertToWon(currency,minorAmount,quote.rate) : null;
  const draft=foreign ? applyTravelTotal(storedDraft,converted?String(converted):'') : storedDraft;
  const rateStatus=requestKey&&!response?'loading':response?.error?'error':'idle';
  const rateMessage=response?.error || (futureDate&&!quote?'미래 날짜의 환율은 아직 확인할 수 없어요.':'');
  const foreignInputError=!enteredForeignAmount.trim() ? '외화 결제 금액을 입력해 주세요.' : !minorAmount
    ? `${currency} 금액을 0보다 크게${currencyInfo(currency).digits ? `, 소수 ${currencyInfo(currency).digits}자리까지` : ' 정수로'} 입력해 주세요.`
    : quote&&!converted?'원화로 환산할 수 있는 금액 범위를 확인해 주세요.':'';

  useEffect(()=>{
    if(!requestKey)return;
    const controller=new AbortController();
    let active=true;
    const timeout=setTimeout(()=>controller.abort(),10000);
    loadTravelRate(currency,rateDate,{signal:controller.signal,provider:travelRateProvider(event)})
      .then(value=>{if(active)setRateResponse({key:requestKey,quote:value});})
      .catch(()=>{if(active){setRateResponse({key:requestKey,error:'환율을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.'});setToast('환율을 불러오지 못했어요.','error');}})
      .finally(()=>clearTimeout(timeout));
    return ()=>{active=false;clearTimeout(timeout);controller.abort();};
  },[requestKey,currency,rateDate,setToast,event.travelType]);
  const enteredTotal=useRef(expense ? String(expense.amount) : null);
  const setDraft=next=>{
    if((foreignDirect||foreignMenus)&&!foreignAmount.trim()&&minorAmount&&(next.sponsored||next.splitMode!==storedDraft.splitMode||(!foreignMenus&&!baseSplitItems(next).every(item=>item.mode==='direct'))))
      setForeignAmount(enteredForeignAmount);
    setDraftState(foreign?next:syncDirectTotal(next,enteredTotal.current!==null));
  };
  const draftSnapshot=JSON.stringify([storedDraft,currency,foreignAmount]);
  const initial=useRef(draftSnapshot);
  const [submitted,setSubmitted]=useState(false);
  const [saving,setSaving]=useState('');
  const saveLock=useRef(false);
  const [issue,setIssue]=useState(null);
  const scrollRef=useRef(null);
  const fields=useRef({});
  const [leaving,setLeaving]=useState(false);
  const [discarded,setDiscarded]=useState(false);
  const directTotal=foreignDirect||foreignMenus||(foreign&&hasAlcoholSplit(draft))?null:directExpenseTotal(draft);
  const totalLabel=menuSplit?'메뉴 가격 합계':'멤버별 합계';
  const validTotal=Number.isSafeInteger(directTotal)&&directTotal>0;
  const totalMismatch=validTotal&&(!foreign||!!converted)&&Number(draft.amount)!==directTotal;
  const totalDifference=Number.isSafeInteger(Number(draft.amount))?Math.abs(Number(draft.amount)-directTotal):null;
  const foreignPayment=foreign&&converted?{currency,minorAmount,rate:quote.rate,rateDate:quote.rateDate,...(quote.source?{source:quote.source}:{})}:undefined;
  function withForeignShares(value) {
    if(!foreignPayment||value.sponsored)return value;
    try {
      if(value.splitMode==='menus')return foreignMenuDraft(value,foreignPayment);
      if(hasAlcoholSplit(value))return foreignAlcoholDraft(value,foreignPayment,order,expense);
      return foreignDirect?{...value,items:foreignDirectItems(value.items,foreignPayment,order,expense)}:value;
    }
    catch(failure) { throw expenseError(failure.field||'split',failure.message); }
  }
  let preview;
  try { preview=expensePreview(withForeignShares(!foreign&&validTotal?{...draft,amount:String(directTotal)}:draft),event.people); }
  catch(failure) { preview={error:failure.message,field:failure.field}; }
  const adjustTotal=()=>{enteredTotal.current=null;setDraftState(syncDirectTotal(draft));};
  useEffect(()=>{setIssue(null);},[storedDraft,currency,foreignAmount,quote]);
  useEffect(()=>{
    if(!issue)return;
    const frame=requestAnimationFrame(()=>{
      const {root,split}=fields.current;
      const target=fields.current[issue.field]||split;
      const input=fields.current[issue.inputKey||`${issue.field}Input`];
      input?.focus?.();
      if(root&&target)target.measureLayout(root,(_x,y)=>scrollRef.current?.scrollTo({y:Math.max(0,y),animated:true}),()=>{});
    });
    return ()=>cancelAnimationFrame(frame);
  },[issue]);
  usePreventRemove(!discarded&&!leaving&&(!!saving||draftSnapshot!==initial.current),({repeat})=>{
    if(saving){setToast('지출을 저장하고 있어요.','info');return;}
    confirm('기록을 나갈까요?','저장하지 않은 변경 사항은 반영되지 않아요.',()=>{setDiscarded(true);repeat();});
  });
  const close=()=>router.canGoBack()?router.back():router.replace('/');
  const handleError=failure=>{
    if(failure.field)setIssue({field:failure.field,message:failure.message,inputKey:failure.inputKey});
    setToast(failure.message||'지출을 저장하지 못했어요.','error');
  };
  const checkDraft=candidate=>{
    validateExpenseDraft(candidate,order);
    validateExpenseDate(event,candidate,expense);
    const checked=expensePreview(candidate,event.people);
    if(!checked.shares)throw expenseError(checked.field||'split',checked.error||'부담액을 확인해 주세요.');
  };
  async function saveChange(change, status, success) {
    if(saveLock.current)return;
    saveLock.current=true;setSaving(status);
    try {
      await commitEvent(event.id,false,change);
      setToast(success);setLeaving(true);onSaved();
    } catch(failure){handleError(failure);}
    finally {saveLock.current=false;setSaving('');}
  }
  const persistExpense=candidate=>{
    try {
      const normalized=normalizeExpense(candidate);
      if(normalized.sponsored){normalized.splitMode=undefined;normalized.alcoholSplit=undefined;normalized.items=[{id:uid(),name:'이건 내가 살게',mode:'equal',amount:normalized.amount,people:[normalized.payer],shares:{}}];}
      return saveChange(current=>{
        validateExpenseRound(current,normalized);
        allocations(normalized,current.people.map(person=>person.id));
        const existing=current.expenses.find(value=>value.id===candidate.id);
        validateExpenseDate(current,normalized,existing);
        if(travelCurrencyOf(current,existing)!==currency)throw Error('여행의 결제 통화를 확인해 주세요.');
        return {...current,expenses:existing?current.expenses.map(value=>value.id===candidate.id?normalized:value):[...current.expenses,normalized]};
      },'save',expense?'지출 변경을 저장했어요.':'지출을 추가했어요.');
    }catch(failure){handleError(failure);}
  };
  const saveExpense=()=>{
    if(saveLock.current)return;
    setSubmitted(true);
    try {
      if(foreign&&(!quote||!converted))throw expenseError('amount',foreignInputError||'결제 날짜에 적용할 환율을 확인해 주세요.');
      if(foreign&&totalMismatch)throw expenseError('split','멤버별 합계를 원화 정산액에 맞춰 주세요.');
      const matched=totalMismatch?syncDirectTotal(draft):draft;
      const candidate=withForeignShares({...matched,foreignPayment});
      checkDraft(candidate);
      const large=Number(candidate.amount)>=LARGE_EXPENSE_WON;
      if(totalMismatch||large)return confirm(totalMismatch?'총 결제금액을 확인해 주세요':'큰 금액의 지출이에요',[
        ...(totalMismatch?[`입력한 총액 ${won(draft.amount)}과 ${totalLabel} ${won(directTotal)}이 달라요. 총 결제금액을 합계로 조정해요.`]:[]),
        ...(large?['0을 더 입력하지 않았는지 금액을 다시 확인해 주세요.']:[]),
        `${draft.name} · ${won(candidate.amount)}으로 저장할까요?`,
      ].join('\n\n'),()=>{if(totalMismatch){enteredTotal.current=null;setDraftState(candidate);}return persistExpense(candidate);});
      return persistExpense(candidate);
    }catch(failure){handleError(failure);}
  };
  return <ConfirmationProvider store={confirmation} scope={event.id}><Screen scrollRef={scrollRef} footer={<Action busy={!!saving} onPress={saveExpense}>{saving==='delete'?'삭제 중…':saving?'저장 중…':'지출 저장'}</Action>}>
    <Stack.Screen options={{title:expense?'지출 수정':'지출 추가',headerLeft:()=> <BackButton onPress={close}/>}}/>
    <ExpenseEditor draft={draft} setDraft={setDraft} event={event} preview={preview} submitted={submitted} issue={issue} fields={fields} ask={confirm}
      notify={(title,message,tone='error')=>setToast(message||title,tone)}
      foreign={foreign} currency={currency} minorAmount={minorAmount} currencyControls={travel?<TravelExpenseCurrency inputRef={node=>{fields.current.amountInput=node;}} currency={currency} amount={enteredForeignAmount} onAmount={setForeignAmount}
        quote={quote} date={date} wonAmount={converted} status={rateStatus} message={rateMessage} onRetry={()=>setRateAttempt(current=>current+1)}
        error={issue?.field==='amount'?issue.message:submitted&&foreign?foreignInputError:''}/>:null}
      onAmountChange={amount=>{enteredTotal.current=amount.trim()?amount:null;}}
      totalNotice={foreignDirect||foreignMenus? <>
        <Text style={s.muted}>{Number.isSafeInteger(minorSum)?`${hasAlcoholSplit(draft)?'공동 비용 + 술값 합계':totalLabel} ${foreignMoney({currency,minorAmount:minorSum})}`:foreignMenus?'메뉴 가격을 확인해 주세요.':'멤버별 부담액과 술값을 확인해 주세요.'}</Text>
        {Number.isSafeInteger(minorSum)&&minorSum>0&&!!minorAmount&&minorSum!==minorAmount&&<>
          <Banner message={`결제 금액 ${foreignMoney({currency,minorAmount})}과 ${totalLabel}가 달라요.`}/>
          <Action quiet onPress={()=>setForeignAmount(formatForeignAmount(currency,minorSum,false))}>결제 금액을 합계로 조정</Action>
        </>}
      </>:directTotal!==null?<>
        <Text style={s.muted}>{Number.isSafeInteger(directTotal)?`${totalLabel} ${won(directTotal)}`:menuSplit?'메뉴 가격을 올바른 범위로 입력해 주세요.':'멤버별 금액을 올바른 범위로 입력해 주세요.'}</Text>
        {totalMismatch?<><Banner message={foreign?`멤버별 합계를 원화 정산액 ${won(converted)}에 맞춰 주세요.`:totalDifference!==null?`입력한 총액 ${won(draft.amount)}과 합계가 ${won(totalDifference)} 달라요.`:`입력한 총 결제금액을 ${totalLabel}에 맞게 조정해 주세요.`}/>{!foreign&&<Action quiet onPress={adjustTotal}>총 결제금액을 합계로 조정</Action>}</>:!foreign&&<Text style={s.muted}>{enteredTotal.current===null?`${totalLabel}가 총 결제금액에 자동 반영돼요.`:`총 결제금액과 ${totalLabel}를 비교해 안내해요.`}</Text>}
      </>:null}
      onDelete={expense?()=>{if(!saveLock.current)confirm('지출을 삭제할까요?',`${draft.name||'이 지출'} · ${won(draft.amount)}을 삭제합니다. 삭제한 지출은 복구할 수 없어요.`,()=>{
        return saveChange(current=>removeExpense(current,draft.id),'delete','지출을 삭제했어요.');
      });}:null}/>
  </Screen></ConfirmationProvider>;
}
