import React, {useEffect,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {useLocalSearchParams, useRouter} from 'expo-router';
import {useIntegratedLedger} from '../../features/ledger/hooks/useIntegratedLedger';
import LedgerLayout from '../../features/ledger/components/LedgerLayout';
import LedgerSummary from '../../features/ledger/components/LedgerSummary';
import LedgerHistory from '../../features/ledger/components/LedgerHistory';
import LedgerSourceNotice from '../../features/ledger/components/LedgerSourceNotice';
import {Banner, Loading} from '../../shared/components/feedback';
import {Button} from '../../shared/components/ui';
import {spacing,textStyles} from '../../shared/theme/tokens';
import {useCategories} from '../../features/expense/hooks/CategoryProvider';
const {shiftLedgerMonth, ledgerToday:today} = require('../../features/ledger/utils/ledger');

export default function LedgerPage() {
  const router = useRouter();
  const categories=useCategories();
  const params = useLocalSearchParams<{month?:string;goalMonth?:string}>();
  const [month,setMonth] = useState(()=>today().slice(0,7));
  useEffect(()=>{if(typeof params.month==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(params.month)&&params.month>='1900-01'&&params.month<=today().slice(0,7))setMonth(params.month);},[params.month]);
  const state = useIntegratedLedger(month);
  const summary = state.result;
  const goalMonth=typeof params.goalMonth==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(params.goalMonth)&&params.goalMonth>='1900-01'&&params.goalMonth<=shiftLedgerMonth(today().slice(0,7),1)?params.goalMonth:undefined;
  const newEntry = () => router.push('/ledger/new');
  return <LedgerLayout refreshing={state.loading} onRefresh={state.reload}>
    <View style={s.month}><Button variant="ghost" accessibilityLabel="이전 달" disabled={month<='1900-01'} onPress={()=>setMonth(shiftLedgerMonth(month,-1))}>‹</Button><Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[textStyles.title,{flexShrink:1,textAlign:'center'}]}>{month.replace('-','년 ')}월</Text><Button variant="ghost" accessibilityLabel="다음 달" disabled={month>=today().slice(0,7)} onPress={()=>setMonth(shiftLedgerMonth(month,1))}>›</Button></View>
    <Banner message={state.error} onRetry={state.retry}/>
    <Banner message={categories.error} onRetry={categories.reload}/>
    {state.loading&&!summary&&<Loading label="가계부와 모임 내역을 불러오고 있어요"/>}
    {summary&&<>
      <LedgerSourceNotice result={summary} onReview={()=>router.push('/spending')}/>
      <LedgerSummary summary={summary} month={month} goalMonth={goalMonth} onGoalClose={()=>router.setParams({goalMonth:undefined})}/>
      <Button onPress={newEntry}>수입·지출 기록하기</Button>
      <LedgerHistory key={month} month={month} entries={summary.entries} categories={summary.categories} onOpenDay={(date,filters)=>router.push({pathname:'/ledger/day/[date]',params:{date,...filters}})}/>
    </>}
  </LedgerLayout>;
}
const s=StyleSheet.create({month:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.xs}});
