import React,{useMemo,useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type {IntegratedEntry,IntegratedLedger} from '../types/integrated-ledger';
import type {LedgerKind} from '../types/ledger';
import LedgerCalendar from './LedgerCalendar';
import IntegratedEntryRow from './IntegratedEntryRow';
import {Button,EmptyState} from '../../../shared/components/ui';
import Sheet from '../../../shared/components/ui/Sheet';
import {colors,layout,radius,spacing,textStyles} from '../../../shared/theme/tokens';
const {ledgerToday}=require('../utils/ledger');
const {formatWonAmount:won}=require('../../../shared/utils/won');

export default function LedgerHistory({month,entries,categories,onOpen,onNew}:{month:string;entries:IntegratedEntry[];categories:IntegratedLedger['categories'];onOpen:(entry:IntegratedEntry)=>void;onNew:()=>void}) {
  const today=ledgerToday();
  const [mode,setMode]=useState<'calendar'|'list'>('calendar');
  const [date,setDate]=useState(()=>month===today.slice(0,7)?today:entries[0]?.date||`${month}-01`);
  const [kind,setKind]=useState<'all'|LedgerKind>('all');
  const [source,setSource]=useState<'all'|'personal'|'group'>('all');
  const [category,setCategory]=useState('');
  const [filtering,setFiltering]=useState(false),[limit,setLimit]=useState(5);
  const filtered=useMemo(()=>entries.filter(entry=>(kind==='all'||entry.kind===kind)&&(source==='all'||entry.source===source)&&(!category||entry.kind==='expense'&&entry.category===category)),[entries,kind,source,category]);
  const visible=mode==='calendar'?filtered.filter(entry=>entry.date===date):filtered;
  const count=Number(kind!=='all')+Number(source!=='all')+Number(!!category);
  const totals=visible.reduce((sum,entry)=>({...sum,[entry.kind]:sum[entry.kind]+BigInt(entry.amount)}),{expense:0n,income:0n});
  const reset=()=>{setKind('all');setSource('all');setCategory('');setLimit(5);};
  const pickDate=(value:string)=>{setDate(value);setLimit(5);};
  const switchMode=(value:'calendar'|'list')=>{setMode(value);setLimit(5);};
  return <View style={s.section}>
    <View style={s.heading}><Text accessibilityRole="header" style={textStyles.label}>나의 소비 내역</Text><Button variant="ghost" icon={<Ionicons name="options-outline" size={layout.icon} color={colors.positive}/>} onPress={()=>setFiltering(true)}>필터{count?` ${count}`:''}</Button></View>
    <View style={s.tabs} accessibilityRole="radiogroup" accessibilityLabel="내역 보기 방식">{(['calendar','list'] as const).map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:mode===value}} onPress={()=>switchMode(value)} style={[s.tab,mode===value&&s.selected]}><Text style={textStyles.label}>{value==='calendar'?'달력':'월 전체 목록'}</Text></Pressable>)}</View>
    {!!count&&<View style={s.heading}><Text style={[textStyles.secondary,s.grow]}>선택한 필터의 기록만 표시하고 있어요.</Text><Button variant="ghost" onPress={reset}>초기화</Button></View>}
    {mode==='calendar'&&<LedgerCalendar month={month} entries={filtered} selected={date} today={today} onSelect={pickDate}/>}
    <View accessibilityLiveRegion="polite" style={s.section}>
      <View style={s.heading}><Text accessibilityRole="header" style={textStyles.label}>{mode==='calendar'?`${Number(date.slice(5,7))}월 ${Number(date.slice(8))}일`:'이달의 기록'} · {visible.length}건</Text></View>
      <Text style={textStyles.secondary}>지출 {won(totals.expense)} · 수입 {won(totals.income)}</Text>
    </View>
    {!visible.length?<EmptyState title={mode==='calendar'?'이날의 기록이 없어요':'조건에 맞는 기록이 없어요'} message={count?'필터를 변경하거나 다른 날짜를 선택해 보세요.':'개인 지출과 모임의 내 부담금을 함께 확인해요.'} action="내역 기록" onAction={onNew}/>:<>
      {visible.slice(0,limit).map(entry=><IntegratedEntryRow key={entry.key} entry={entry} onPress={()=>onOpen(entry)}/>)}
      {visible.length>5&&<View style={s.heading}>{visible.length>limit&&<Button variant="ghost" onPress={()=>setLimit(current=>current+10)}>더 보기 ({Math.min(limit,visible.length)}/{visible.length})</Button>}{limit>5&&<Button variant="ghost" onPress={()=>setLimit(5)}>접기</Button>}</View>}
    </>}
    <Sheet visible={filtering} title="내역 필터" onClose={()=>setFiltering(false)}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.section}>
        <Text style={textStyles.label}>출처</Text><View style={s.tabs} accessibilityRole="radiogroup" accessibilityLabel="기록 출처">{(['all','personal','group'] as const).map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:source===value}} onPress={()=>{setSource(value);setLimit(5);}} style={[s.tab,source===value&&s.selected]}><Text style={textStyles.body}>{value==='all'?'전체':value==='personal'?'개인':'모임'}</Text></Pressable>)}</View>
        <Text style={textStyles.label}>종류</Text><View style={s.tabs} accessibilityRole="radiogroup" accessibilityLabel="기록 종류">{(['all','expense','income'] as const).map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:kind===value}} onPress={()=>{setKind(value);setCategory('');setLimit(5);}} style={[s.tab,kind===value&&s.selected]}><Text style={textStyles.body}>{value==='all'?'전체':value==='expense'?'지출':'수입'}</Text></Pressable>)}</View>
        <Text style={textStyles.label}>지출 카테고리</Text><View style={s.categories} accessibilityRole="radiogroup" accessibilityLabel="지출 카테고리">{[{id:'',label:'전체 카테고리'},...categories].map(item=><Pressable key={item.id} accessibilityRole="radio" accessibilityState={{checked:category===item.id}} onPress={()=>{setCategory(item.id);if(item.id)setKind('expense');setLimit(5);}} style={[s.chip,category===item.id&&s.selected]}><Text style={textStyles.body}>{item.label}</Text></Pressable>)}</View>
        <Button variant="ghost" onPress={reset}>필터 초기화</Button><Button onPress={()=>setFiltering(false)}>적용된 내역 보기</Button>
      </ScrollView>
    </Sheet>
  </View>;
}
const s=StyleSheet.create({section:{gap:spacing.md},heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,flexWrap:'wrap'},grow:{flex:1},tabs:{flexDirection:'row',gap:spacing.sm},tab:{flex:1,minHeight:layout.touch,alignItems:'center',justifyContent:'center',paddingHorizontal:spacing.xs,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button},selected:{backgroundColor:colors.primarySoft,borderColor:colors.positive},categories:{flexDirection:'row',flexWrap:'wrap',gap:spacing.sm},chip:{minHeight:layout.touch,paddingHorizontal:spacing.md,justifyContent:'center',borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button}});
