import React,{useMemo,useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type {IntegratedEntry,IntegratedLedger,LedgerHistoryFilters} from '../types/integrated-ledger';
import type {LedgerKind} from '../types/ledger';
import LedgerCalendar from './LedgerCalendar';
import {filterLedgerEntries} from '../utils/ledger-history';
import {Button} from '../../../shared/components/ui';
import Sheet from '../../../shared/components/ui/Sheet';
import {colors,layout,radius,spacing,textStyles} from '../../../shared/theme/tokens';
const {ledgerToday}=require('../utils/ledger');

export default function LedgerHistory({month,entries,categories,onOpenDay}:{month:string;entries:IntegratedEntry[];categories:IntegratedLedger['categories'];onOpenDay:(date:string,filters:LedgerHistoryFilters)=>void}) {
  const today=ledgerToday();
  const [date,setDate]=useState(()=>month===today.slice(0,7)?today:entries[0]?.date||`${month}-01`);
  const [kind,setKind]=useState<'all'|LedgerKind>('all');
  const [source,setSource]=useState<'all'|'personal'|'group'>('all');
  const [category,setCategory]=useState('');
  const [filtering,setFiltering]=useState(false);
  const filtered=useMemo(()=>filterLedgerEntries(entries,{kind,source,category}),[entries,kind,source,category]);
  const count=Number(kind!=='all')+Number(source!=='all')+Number(!!category);
  const reset=()=>{setKind('all');setSource('all');setCategory('');};
  const pickDate=(value:string)=>{setDate(value);onOpenDay(value,{kind,source,category});};
  return <View style={s.section}>
    <View style={s.heading}><Text accessibilityRole="header" style={textStyles.label}>나의 소비 내역</Text><Button variant="ghost" icon={<Ionicons name="options-outline" size={layout.icon} color={colors.positive}/>} onPress={()=>setFiltering(true)}>필터{count?` ${count}`:''}</Button></View>
    {!!count&&<View style={s.heading}><Text style={[textStyles.secondary,s.grow]}>선택한 필터의 기록만 표시하고 있어요.</Text><Button variant="ghost" onPress={reset}>초기화</Button></View>}
    <LedgerCalendar month={month} entries={filtered} selected={date} today={today} onSelect={pickDate}/>
    <Sheet visible={filtering} title="내역 필터" onClose={()=>setFiltering(false)}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.section}>
        <Text style={textStyles.label}>출처</Text><View style={s.tabs} accessibilityRole="radiogroup" accessibilityLabel="기록 출처">{(['all','personal','group'] as const).map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:source===value}} onPress={()=>{setSource(value);}} style={[s.tab,source===value&&s.selected]}><Text style={textStyles.body}>{value==='all'?'전체':value==='personal'?'개인':'모임'}</Text></Pressable>)}</View>
        <Text style={textStyles.label}>종류</Text><View style={s.tabs} accessibilityRole="radiogroup" accessibilityLabel="기록 종류">{(['all','expense','income'] as const).map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:kind===value}} onPress={()=>{setKind(value);setCategory('');}} style={[s.tab,kind===value&&s.selected]}><Text style={textStyles.body}>{value==='all'?'전체':value==='expense'?'지출':'수입'}</Text></Pressable>)}</View>
        <Text style={textStyles.label}>지출 카테고리</Text><View style={s.categories} accessibilityRole="radiogroup" accessibilityLabel="지출 카테고리">{[{id:'',label:'전체 카테고리'},...categories].map(item=><Pressable key={item.id} accessibilityRole="radio" accessibilityState={{checked:category===item.id}} onPress={()=>{setCategory(item.id);if(item.id)setKind('expense');}} style={[s.chip,category===item.id&&s.selected]}><Text style={textStyles.body}>{item.label}</Text></Pressable>)}</View>
        <Button variant="ghost" onPress={reset}>필터 초기화</Button><Button onPress={()=>setFiltering(false)}>적용된 내역 보기</Button>
      </ScrollView>
    </Sheet>
  </View>;
}
const s=StyleSheet.create({section:{gap:spacing.md},heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm,flexWrap:'wrap'},grow:{flex:1},tabs:{flexDirection:'row',gap:spacing.sm},tab:{flex:1,minHeight:layout.touch,alignItems:'center',justifyContent:'center',paddingHorizontal:spacing.xs,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button},selected:{backgroundColor:colors.primarySoft,borderColor:colors.positive},categories:{flexDirection:'row',flexWrap:'wrap',gap:spacing.sm},chip:{minHeight:layout.touch,paddingHorizontal:spacing.md,justifyContent:'center',borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button}});
