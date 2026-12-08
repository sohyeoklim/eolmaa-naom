import {useCallback,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {useAuth} from '../../user/hooks/AuthProvider';
import {ledgerGoalApi} from '../api/ledger-goal';
import type {LedgerGoal,LedgerGoalSave} from '../types/ledger-goal';

export function useLedgerGoal(month:string) {
  const {session,requestAccount}=useAuth();const token=session?.token;
  const request=useRef(requestAccount);request.current=requestAccount;
  const key=JSON.stringify([token,month]);
  const epoch=useRef(0),focused=useRef(false),saving=useRef<{key:string;epoch:number}|null>(null);
  const [state,setState]=useState<{key:string;data:LedgerGoal|null;loading:boolean;error:string}>({key:'',data:null,loading:true,error:''});
  const reload=useCallback(async()=>{
    if(!focused.current||!token||saving.current?.key===key)return;
    const current=++epoch.current;
    setState(previous=>({key,data:previous.key===key?previous.data:null,loading:true,error:''}));
    try {
      const data=await ledgerGoalApi(request.current,token).get(month);
      if(focused.current&&epoch.current===current)setState({key,data,loading:false,error:''});
    }catch(error){if(focused.current&&epoch.current===current)setState(previous=>({key,data:previous.key===key?previous.data:null,loading:false,error:error instanceof Error?error.message:'소비 목표를 불러오지 못했어요.'}));}
  },[key,month,token]);
  useFocusEffect(useCallback(()=>{
    focused.current=true;reload();
    const listener=AppState.addEventListener('change',next=>{if(next==='active')reload();});
    return()=>{focused.current=false;++epoch.current;listener.remove();};
  },[reload]));
  const save=useCallback(async(value:LedgerGoalSave)=>{
    if(!token||!focused.current)throw Error('다시 로그인해 주세요.');
    if(saving.current?.key===key)throw Error('소비 목표를 저장하고 있어요.');
    const current=++epoch.current;saving.current={key,epoch:current};
    try {
      const data=await ledgerGoalApi(request.current,token).save(month,value);
      if(!focused.current||epoch.current!==current)throw Error('화면이 바뀌었어요. 목표 설정을 다시 확인해 주세요.');
      setState({key,data,loading:false,error:''});return data;
    }finally{if(saving.current?.epoch===current)saving.current=null;}
  },[key,month,token]);
  return {...(state.key===key?state:{data:null,loading:true,error:''}),reload,save};
}
