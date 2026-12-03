import React, { useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../features/user/hooks/AuthProvider';
import SpendingView from '../../features/spending/components/SpendingView';
import { useAccount } from '../../features/account/hooks/AccountProvider';
import { today } from '../../shared/utils/workspace';
const { canEditGroup } = require('../../features/group/utils/shared-groups');
const { linkedSpendingMember, spendingMemberId, setSpendingMember, spendingRecords, spendingPeriod, spendingSummary, closedSpendingGroups, spendingTrend } = require('../../features/spending/utils/spending');

export default function SpendingScreen() {
  const { db, commitEvent, refreshSharing, setToast } = useAccount();
  const { session } = useAuth();
  const router = useRouter();
  const [todayKey, setTodayKey] = useState(today);
  const [period, setPeriod] = useState('month');
  const [custom, setCustom] = useState(() => ({ start: `${today().slice(0, 7)}-01`, end: today() }));
  const [filters, setFilters] = useState({ eventId: '', categoryId: '' });
  useFocusEffect(React.useCallback(() => { setTodayKey(today()); refreshSharing(); }, [refreshSharing]));
  const source = useMemo(() => spendingRecords(db.events, session?.user.id), [db.events, session?.user.id]);
  const result = useMemo(() => {
    try {
      const range = spendingPeriod(period, todayKey, custom);
      const summary = spendingSummary(source.records, range, filters);
      const previous = range.comparison ? spendingSummary(source.records, range.comparison, filters) : null;
      return { range, summary, previous, detailGroups: closedSpendingGroups(summary.records, db.events),
        trend: spendingTrend(source.records, range.end, filters), error: '' };
    } catch (error) { return { error: error.message }; }
  }, [source, db.events, period, todayKey, custom, filters]);
  const mappingGroups = db.events.filter(event => event.expenses?.length && canEditGroup(event) && !event.settlementFinalized && !event.sharing?.memberId && !linkedSpendingMember(event, session?.user.id));
  const mapMember = async (eventId, memberId) => {
    try {
      await commitEvent(eventId, null, event => setSpendingMember(event, session?.user.id, memberId));
      setToast('이 모임의 내 멤버를 저장했어요.');
      return true;
    } catch (error) { setToast(error.message || '내 멤버를 설정하지 못했어요.', 'error'); return false; }
  };
  return <SpendingView result={result} source={source} groups={db.events} mappingGroups={mappingGroups}
    getMemberId={event => spendingMemberId(event, session?.user.id)} onMapMember={mapMember}
    period={period} onPeriod={setPeriod} custom={custom} onCustom={setCustom} today={todayKey} filters={filters} onFilters={setFilters}
    onOpenGroup={id => router.push({ pathname: '/group/[id]', params: { id } })}
    onOpenExpense={record => router.push({ pathname: '/expense/[id]', params: { groupId: record.eventId, id: record.expenseId } })}/>;
}
