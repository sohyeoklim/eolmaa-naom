import React, { useEffect, useMemo, useRef, useState } from 'react';
import {AppState} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../features/user/hooks/AuthProvider';
import SpendingView from '../../features/spending/components/SpendingView';
import { useAccount } from '../../features/account/hooks/AccountProvider';
import {useCategories} from '../../features/expense/hooks/CategoryProvider';
import {useLedgerSpending} from '../../features/ledger/hooks/useLedgerSpending';
const {ledgerToday:today}=require('../../features/ledger/utils/ledger');
const {spendingQueryRange,integratedSpendingRecords,integratedSpendingSummary,integratedSpendingTrend,integratedClosedSpendingGroups}=require('../../features/spending/utils/integrated-spending');
const {selectableExpenseCategories}=require('../../features/expense/utils/expense-categories');
const { canEditGroup } = require('../../features/group/utils/shared-groups');
const { linkedSpendingMember, spendingMemberId, setSpendingMember, spendingPeriod, groupSpendingBreakdowns } = require('../../features/spending/utils/spending');

export default function SpendingScreen() {
  const { db, commitEvent, refreshSharing, refreshAccount, ready, sharingLoaded, error:accountError,
    sharingError, accountRefreshError, pendingSaves, accountRefreshing, sharingRefreshing, loadData, retrySave, setToast } = useAccount();
  const { session } = useAuth();
  const router = useRouter();
  const categories=useCategories();
  const [todayKey, setTodayKey] = useState(today);
  const [period, setPeriod] = useState('month');
  const [custom, setCustom] = useState(() => ({ start: `${today().slice(0, 7)}-01`, end: today() }));
  const [filters, setFilters] = useState({ source:'all', eventId: '', categoryId: '' });
  const snapshot=useRef(null);
  const snapshotKey=JSON.stringify([session?.token,todayKey,period,custom.start,custom.end,filters.source,filters.eventId,filters.categoryId]);
  useFocusEffect(React.useCallback(() => {
    const refresh=()=>{setTodayKey(today());refreshAccount();refreshSharing();};refresh();
    const listener=AppState.addEventListener('change',next=>{if(next==='active')refresh();});
    return()=>listener.remove();
  }, [refreshAccount,refreshSharing]));
  const periodResult=useMemo(()=>{try{return {range:spendingPeriod(period,todayKey,custom),error:''};}catch(error){return {range:null,error:error.message};}},[period,todayKey,custom]);
  const query=periodResult.range?spendingQueryRange(periodResult.range):{start:'',end:''};
  const personal=useLedgerSpending(query.start,query.end,filters.source!=='group');
  const needsGroups=filters.source!=='personal';
  const dataError=[personal.error,categories.error,needsGroups&&accountError,needsGroups&&sharingError,needsGroups&&accountRefreshError].filter(Boolean).join('\n');
  const loading=!periodResult.error&&(personal.loading||categories.loading||needsGroups&&(!ready||!sharingLoaded||pendingSaves>0||accountRefreshing||sharingRefreshing));
  const source = useMemo(() => {
    try{return integratedSpendingRecords(personal.items||[],needsGroups?db.events:[],session?.user.id,categories.items);}
    catch(error){return {records:[],groupRecords:[],missingGroups:[],issues:[],error:error.message};}
  }, [personal.items,needsGroups,db.events,session?.user.id,categories.items]);
  const categoryOptions=useMemo(()=>{
    const options=new Map(selectableExpenseCategories(categories.items).map(item=>[item.id,item]));
    for(const record of [...source.records,...source.groupRecords])if(!options.has(record.categoryId))options.set(record.categoryId,{id:record.categoryId,label:record.categoryLabel});
    options.set('uncategorized',{id:'uncategorized',label:'미분류'});return [...options.values()];
  },[categories.items,source]);
  const result = useMemo(() => {
    try {
      const error=periodResult.error||dataError||source.error||'';
      if(error||loading)return snapshot.current?.key===snapshotKey?{...snapshot.current.result,error}:{error};
      const range = periodResult.range;
      const summary = integratedSpendingSummary(source.records, range, filters, source.groupRecords);
      const previous = range.comparison ? integratedSpendingSummary(source.records, range.comparison, filters) : null;
      return { range, summary, previous, groupBreakdowns:groupSpendingBreakdowns(summary.groups), detailGroups: integratedClosedSpendingGroups(summary.records, db.events),
        trend: integratedSpendingTrend(source.records, range.end, filters), error: '' };
    } catch (error) { return { error: error.message }; }
  }, [source, db.events, periodResult, filters,dataError,loading,snapshotKey]);
  useEffect(()=>{
    if(result.summary&&!result.error&&!loading)snapshot.current={key:snapshotKey,result};
  },[result,loading,snapshotKey]);
  const mappingGroups = needsGroups?db.events.filter(event => event.expenses?.length && canEditGroup(event) && !event.settlementFinalized && !event.sharing?.memberId && !linkedSpendingMember(event, session?.user.id)):[];
  const reload=()=>Promise.all([personal.reload(),ready?accountError?retrySave():refreshAccount({manual:true}):loadData(),refreshSharing(),categories.reload()]);
  const mapMember = async (eventId, memberId) => {
    try {
      await commitEvent(eventId, null, event => setSpendingMember(event, session?.user.id, memberId));
      setToast('이 모임의 내 멤버를 저장했어요.');
      return true;
    } catch (error) { setToast(error.message || '내 멤버를 설정하지 못했어요.', 'error'); return false; }
  };
  return <SpendingView result={result} source={source} groups={db.events} mappingGroups={mappingGroups} userName={session?.user.fullName||session?.user.nickname||'회원'}
    loading={loading&&!dataError} onReload={reload}
    categories={categoryOptions}
    getMemberId={event => spendingMemberId(event, session?.user.id)} onMapMember={mapMember}
    period={period} onPeriod={setPeriod} custom={custom} onCustom={setCustom} today={todayKey} filters={filters} onFilters={setFilters}
    onOpenGroup={id => router.push({ pathname: '/group/[id]', params: { id } })}
    onOpenExpense={record => record.source==='personal'?router.push({pathname:'/ledger/[id]',params:{id:record.id}}):router.push({ pathname: '/expense/[id]', params: { groupId: record.eventId, id: record.expenseId } })}/>;
}
