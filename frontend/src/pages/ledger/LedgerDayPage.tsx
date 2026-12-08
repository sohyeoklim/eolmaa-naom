import React from 'react';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {useIntegratedLedger} from '../../features/ledger/hooks/useIntegratedLedger';
import {useCategories} from '../../features/expense/hooks/CategoryProvider';
import type {LedgerHistoryFilters} from '../../features/ledger/types/integrated-ledger';
import {filterLedgerEntries} from '../../features/ledger/utils/ledger-history';
import LedgerDayHistory from '../../features/ledger/components/LedgerDayHistory';
import LedgerLayout from '../../features/ledger/components/LedgerLayout';
import LedgerSourceNotice from '../../features/ledger/components/LedgerSourceNotice';
import {Banner,Loading} from '../../shared/components/feedback';
import {EmptyState} from '../../shared/components/ui';
const {validDateKey}=require('../../shared/utils/calendar-dates');
const {ledgerToday}=require('../../features/ledger/utils/ledger');

export default function LedgerDayPage() {
  const params=useLocalSearchParams<{date?:string;kind?:string;source?:string;category?:string}>();
  const router=useRouter();
  const date=params.date;
  if(typeof date!=='string'||!validDateKey(date)||date<'1900-01-01'||date>ledgerToday())return <LedgerLayout>
    <EmptyState title="날짜를 확인해 주세요" message="1900년부터 오늘까지의 날짜를 선택해 주세요." action="가계부로 돌아가기" onAction={()=>router.replace('/ledger')}/>
  </LedgerLayout>;
  const filters:LedgerHistoryFilters={kind:params.kind==='income'||params.kind==='expense'?params.kind:'all',source:params.source==='personal'||params.source==='group'?params.source:'all',category:typeof params.category==='string'?params.category:''};
  return <LedgerDayContent date={date} filters={filters}/>;
}

function LedgerDayContent({date,filters}:{date:string;filters:LedgerHistoryFilters}) {
  const router=useRouter();
  const categories=useCategories();
  const state=useIntegratedLedger(date.slice(0,7));
  const result=state.result;
  const entries=result?filterLedgerEntries(result.entries,filters).filter(entry=>entry.date===date):null;
  return <LedgerDayHistory date={date} entries={entries} filtered={filters.kind!=='all'||filters.source!=='all'||!!filters.category}
    refreshing={state.loading} onRefresh={()=>{state.reload();categories.reload();}}
    feedback={<><Banner message={state.error} onRetry={state.retry}/><Banner message={categories.error} onRetry={categories.reload}/>
      {state.loading&&!result&&<Loading label="이 날짜의 내역을 불러오고 있어요"/>}
      {result&&<LedgerSourceNotice result={result} onReview={()=>router.push('/spending')}/>}</>}
    onNew={()=>router.push({pathname:'/ledger/new',params:{date}})}
    onOpen={entry=>entry.source==='personal'?router.push({pathname:'/ledger/[id]',params:{id:entry.id}}):router.push({pathname:'/expense/[id]',params:{id:entry.id,groupId:entry.eventId}})}/>;
}
