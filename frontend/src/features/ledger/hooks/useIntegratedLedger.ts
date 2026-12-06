import {useCallback,useMemo} from 'react';
import {useFocusEffect} from 'expo-router';
import {useAuth} from '../../user/hooks/AuthProvider';
import {useAccount} from '../../account/hooks/AccountProvider';
import {useLedgerMonth} from './useLedgerMonth';
import type {IntegratedLedger} from '../types/integrated-ledger';
import {useCategories} from '../../expense/hooks/CategoryProvider';
const {integratedLedger} = require('../utils/integrated-ledger');
const {ledgerToday} = require('../utils/ledger');

export function useIntegratedLedger(month:string) {
  const personal = useLedgerMonth(month);
  const categories=useCategories();
  const {session} = useAuth();
  const {db,ready,error,sharingLoaded,sharingError,sharingRefreshing,refreshSharing,refreshAccount,
    accountRefreshing,accountRefreshError,pendingSaves,loadData,retrySave} = useAccount();
  useFocusEffect(useCallback(()=>{refreshAccount();refreshSharing();},[refreshAccount,refreshSharing]));
  const failure = [personal.error,error,sharingError,accountRefreshError].filter(Boolean).join('\n');
  const result:IntegratedLedger|null = useMemo(()=>{
    if (!personal.items || !ready || !sharingLoaded || failure || pendingSaves>0) return null;
    return integratedLedger(personal.items,db.events,session?.user.id,month,ledgerToday(),categories.items);
  },[personal.items,ready,sharingLoaded,failure,pendingSaves,db.events,session?.user.id,month,categories.items]);
  const reload = useCallback(async()=>{
    await Promise.all([personal.reload(),ready?refreshAccount({manual:true}):loadData(),refreshSharing()]);
  },[personal.reload,refreshAccount,refreshSharing,ready,loadData]);
  return {result,error:failure,reload,retry:error?(ready?retrySave:loadData):reload,
    loading:personal.loading||accountRefreshing||sharingRefreshing||pendingSaves>0||(!failure&&(!ready||!sharingLoaded))};
}
