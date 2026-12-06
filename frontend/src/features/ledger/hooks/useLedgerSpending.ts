import {useCallback,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {useAuth} from '../../user/hooks/AuthProvider';
import {ledgerApi} from '../api/ledger';
import type {LedgerEntry} from '../types/ledger';

// The key includes the session: a prior account/range must never appear in a new query.
export function useLedgerSpending(start:string,end:string,enabled=true) {
  const {session,requestAccount}=useAuth();
  const token=session?.token;
  const request=useRef(requestAccount);request.current=requestAccount;
  const key=JSON.stringify([token,start,end,enabled]);
  const epoch=useRef(0),focused=useRef(false);
  const [state,setState]=useState<{key:string;items:LedgerEntry[]|null;loading:boolean;error:string}>({key:'',items:null,loading:true,error:''});
  const reload=useCallback(async()=>{
    if(!focused.current||!token||!enabled||!end)return;
    const current=++epoch.current;
    setState(previous=>({key,items:previous.key===key?previous.items:null,loading:true,error:''}));
    try {
      const result=await ledgerApi(request.current,token).spending(start,end);
      if(focused.current&&current===epoch.current)setState({key,items:result.items,loading:false,error:''});
    } catch(error) {
      if(focused.current&&current===epoch.current)setState(previous=>({key,items:previous.key===key?previous.items:null,loading:false,error:error instanceof Error?error.message:'개인 소비 내역을 불러오지 못했어요.'}));
    }
  },[token,start,end,enabled,key]);
  useFocusEffect(useCallback(()=>{
    focused.current=true;reload();
    const listener=AppState.addEventListener('change',next=>{if(next==='active')reload();});
    return()=>{focused.current=false;++epoch.current;listener.remove();};
  },[reload]));
  return {...(!enabled||!end?{items:[],loading:false,error:''}:state.key===key?state:{items:null,loading:true,error:''}),reload};
}
