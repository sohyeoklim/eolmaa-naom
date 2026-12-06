import {useCallback, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {useAuth} from '../../user/hooks/AuthProvider';
import {ledgerApi} from '../api/ledger';
import type {LedgerEntry} from '../types/ledger';

export function useLedgerMonth(month:string) {
  const {session, requestAccount} = useAuth();
  const requestRef = useRef(requestAccount);
  requestRef.current = requestAccount;
  const token = session?.token;
  const epoch = useRef(0), focused = useRef(false);
  const [state, setState] = useState<{month:string;items:LedgerEntry[] | null;loading:boolean;error:string}>({month,items:null,loading:true,error:''});
  const reload = useCallback(async () => {
    if (!token || !focused.current) return;
    const current = ++epoch.current;
    setState(previous => ({month, items:previous.month === month ? previous.items : null, loading:true, error:''}));
    try {
      const result = await ledgerApi(requestRef.current, token).month(month);
      if (focused.current && current === epoch.current) setState({month,items:result.items,loading:false,error:''});
    } catch (error) {
      if (focused.current && current === epoch.current) setState(previous => ({...previous,loading:false,error:error instanceof Error ? error.message : '가계부를 불러오지 못했어요.'}));
    }
  }, [month, token]);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    reload();
    const listener = AppState.addEventListener('change', next => {if (next === 'active') reload();});
    return () => {focused.current = false; ++epoch.current; listener.remove();};
  }, [reload]));
  return {...(state.month === month ? state : {month,items:null,loading:true,error:''}), reload};
}
