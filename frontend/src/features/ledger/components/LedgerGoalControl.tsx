import React,{useEffect,useRef,useState} from 'react';
import {Keyboard,ScrollView,StyleSheet,Switch,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useLedgerGoal} from '../hooks/useLedgerGoal';
import type {LedgerGoal,LedgerGoalSave} from '../types/ledger-goal';
import {Button} from '../../../shared/components/ui';
import Sheet from '../../../shared/components/ui/Sheet';
import {MoneyInput} from '../../../shared/components/form-ui';
import {Banner,Loading} from '../../../shared/components/feedback';
import {colors,layout,radius,spacing,textStyles,typography} from '../../../shared/theme/tokens';
const {goalAmount,goalProgress}=require('../utils/ledger-goal');
const {ledgerToday,shiftLedgerMonth}=require('../utils/ledger');
const {formatWonAmount:won}=require('../../../shared/utils/won');

export default function LedgerGoalControl({month,expense,requestedMonth,onRequestClose}:{month:string;expense:bigint;requestedMonth?:string;onRequestClose?:()=>void}) {
  const state=useLedgerGoal(month);
  const [editingMonth,setEditingMonth]=useState('');
  useEffect(()=>{if(requestedMonth)setEditingMonth(requestedMonth);},[requestedMonth]);
  const close=()=>{setEditingMonth('');onRequestClose?.();};
  const progress=state.data?goalProgress(expense,state.data.amount):null;
  const tone=progress?.level===100?colors.error:progress?.level===80?colors.negative:colors.positive;
  const current=month===ledgerToday().slice(0,7);
  return <View style={s.section}>
    <View style={s.row}><Text style={[textStyles.label,s.grow]}>{Number(month.slice(5))}월 나의 실질 소비</Text><Button variant="ghost" onPress={()=>setEditingMonth(month)} disabled={!state.data}>목표 {state.data?.amount?'변경':'설정'}</Button></View>
    <Text style={s.amount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} accessibilityLabel={`실질 소비 ${won(expense)}`}>{won(expense)}</Text>
    <Banner message={state.error} onRetry={state.reload}/>
    {state.loading&&!state.data&&<Loading label="소비 목표를 불러오고 있어요"/>}
    {state.data&&(!progress?<Text style={textStyles.secondary}>{current?'이번 달 소비 목표를 정해보세요.':`${Number(month.slice(5))}월 소비 목표를 정해보세요.`}</Text>:<View style={s.section} accessibilityLiveRegion="polite">
      <View style={s.row}><Text style={textStyles.secondary}>월 소비 목표 {won(state.data.amount)}</Text><Text style={[textStyles.label,{color:tone}]}>{progress.percentage}% 사용</Text></View>
      <View accessibilityRole="progressbar" accessibilityLabel="월 소비 목표 사용률" accessibilityValue={{min:0,max:100,now:progress.width,text:`${progress.percentage}% 사용`}} style={s.track}><View style={[s.bar,{width:`${progress.width}%`,backgroundColor:tone}]}/></View>
      <View style={s.row}>{progress.level>=80&&<Ionicons name="alert-circle-outline" size={layout.icon} color={tone}/>}<Text style={[textStyles.label,s.grow,{color:tone}]}>{progress.message}</Text></View>
    </View>)}
    {!!editingMonth&&<GoalEditor key={editingMonth} month={editingMonth} onClose={close} onSaved={()=>{state.reload();close();}} onNextMonth={editingMonth===ledgerToday().slice(0,7)?()=>setEditingMonth(shiftLedgerMonth(editingMonth,1)):undefined}/>}
  </View>;
}

function GoalEditor({month,onClose,onSaved,onNextMonth}:{month:string;onClose:()=>void;onSaved:()=>void;onNextMonth?:()=>void}) {
  const state=useLedgerGoal(month);const busy=useRef(false);
  return <Sheet visible title={`${Number(month.slice(0,4))}년 ${Number(month.slice(5))}월 소비 목표`} onClose={()=>{if(!busy.current)onClose();}}>
    <Banner message={state.error} onRetry={state.reload}/>
    {state.loading&&!state.data&&<Loading label="소비 목표 설정을 불러오고 있어요"/>}
    {state.data&&<GoalForm key={`${month}:${state.data.revision}:${state.data.settingsRevision}`} initial={state.data} onReload={state.reload} onNextMonth={onNextMonth} onSave={async value=>{busy.current=true;try{await state.save(value);onSaved();}finally{busy.current=false;}}}/>}
  </Sheet>;
}

function GoalForm({initial,onSave,onReload,onNextMonth}:{initial:LedgerGoal;onSave:(value:LedgerGoalSave)=>Promise<void>;onReload:()=>void;onNextMonth?:()=>void}) {
  const [amount,setAmount]=useState(initial.amount===null?'':String(initial.amount));
  const [threshold,setThreshold]=useState(initial.thresholdEnabled),[reminder,setReminder]=useState(initial.reminderEnabled);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[conflict,setConflict]=useState(false);
  const lock=useRef(false);
  async function save(remove=false) {
    if(lock.current||conflict)return;
    const value=remove?null:goalAmount(amount);
    if(!remove&&value===null){setError('목표 금액은 1원 이상의 정수로 입력해 주세요.');return;}
    Keyboard.dismiss();lock.current=true;setBusy(true);setError('');
    try{await onSave({amount:value,expectedRevision:initial.revision,thresholdEnabled:threshold,reminderEnabled:reminder,settingsRevision:initial.settingsRevision});}
    catch(error){setConflict((error as {status?:number}).status===409);setError(error instanceof Error?error.message:'소비 목표를 저장하지 못했어요.');}
    finally{lock.current=false;setBusy(false);}
  }
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.section}>
    <View pointerEvents={busy?'none':'auto'}>
      <MoneyInput label="소비 목표 금액 (원)" value={amount} onChangeText={setAmount} placeholder="0" large error={undefined}/>
    </View>
    {initial.previousAmount!==null&&<Button variant="ghost" disabled={busy} onPress={()=>setAmount(String(initial.previousAmount))}>지난달과 동일하게 설정 ({won(initial.previousAmount)})</Button>}
    <Text style={textStyles.secondary}>이 달에만 적용해요. 다음 달 목표는 새로 설정해 주세요.</Text>
    <View style={s.row}><Text style={[textStyles.body,s.grow]}>목표 80%·100% 도달 알림</Text><Switch accessibilityLabel="소비 목표 도달 알림" value={threshold} disabled={busy} onValueChange={setThreshold}/></View>
    <View style={s.row}><Text style={[textStyles.body,s.grow]}>매월 말일 다음 달 목표 설정 알림</Text><Switch accessibilityLabel="말일 소비 목표 설정 알림" value={reminder} disabled={busy} onValueChange={setReminder}/></View>
    <Text style={textStyles.secondary}>알림 설정은 매달 유지해요. 기기 푸시는 알림 설정에서 켤 수 있어요.</Text>
    <Banner message={error}/>
    {conflict&&<Button variant="ghost" onPress={onReload}>최신 설정 불러오기</Button>}
    <Button busy={busy} disabled={busy||conflict} onPress={()=>save()}>소비 목표 저장</Button>
    {initial.amount===null&&<Button variant="ghost" disabled={busy||conflict} onPress={()=>save(true)}>알림 설정만 저장</Button>}
    {initial.amount!==null&&<Button variant="ghost" disabled={busy||conflict} onPress={()=>save(true)}>이 달의 목표 해제</Button>}
    {onNextMonth&&<Button variant="ghost" disabled={busy} onPress={onNextMonth}>다음 달 목표 미리 설정</Button>}
  </ScrollView>;
}
const s=StyleSheet.create({section:{gap:spacing.md},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,flexWrap:'wrap'},grow:{flex:1,minWidth:0},amount:{...textStyles.title,fontSize:typography.size.hero,lineHeight:typography.line.hero,fontVariant:typography.tabular},track:{height:spacing.sm,backgroundColor:colors.border,borderRadius:radius.full,overflow:'hidden'},bar:{height:'100%',borderRadius:radius.full}});
