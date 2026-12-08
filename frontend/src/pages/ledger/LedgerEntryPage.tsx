import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useLocalSearchParams, usePreventRemove, useRouter} from 'expo-router';
import {useAuth} from '../../features/user/hooks/AuthProvider';
import {ledgerApi} from '../../features/ledger/api/ledger';
import LedgerLayout from '../../features/ledger/components/LedgerLayout';
import LedgerForm from '../../features/ledger/components/LedgerForm';
import type {LedgerDraft, LedgerEntry} from '../../features/ledger/types/ledger';
import {Banner, Loading} from '../../shared/components/feedback';
import {Button} from '../../shared/components/ui';
import {useToast} from '../../shared/components/ui/ToastProvider';
import {uid} from '../../shared/utils/workspace';
const {ledgerToday:today} = require('../../features/ledger/utils/ledger');
const {validDateKey}=require('../../shared/utils/calendar-dates');

export default function LedgerEntryPage({editing=false}:{editing?:boolean}) {
  const params = useLocalSearchParams<{id?:string;kind?:string;date?:string}>();
  const router = useRouter();
  const {requestAccount,session} = useAuth();
  const toast = useToast();
  const requestRef = useRef(requestAccount); requestRef.current = requestAccount;
  const token = session?.token;
  const [draftId] = useState(uid);
  const [draftDate] = useState(()=>typeof params.date==='string'&&validDateKey(params.date)&&params.date>='1900-01-01'&&params.date<=today()?params.date:today());
  const [entry,setEntry] = useState<LedgerEntry|null>(null);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(editing);
  const [missing,setMissing] = useState(false);
  const [saving,setSaving] = useState(false);
  const [completion,setCompletion] = useState<{message:string;month:string}|null>(null);
  usePreventRemove(saving,()=>toast('기록을 저장하고 있어요. 잠시 기다려 주세요.','info'));
  const generation = useRef(0);
  const mounted = useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;++generation.current;};},[]);
  const reload = useCallback(async()=>{
    if (!editing || !params.id || !token) return;
    const current = ++generation.current;
    setLoading(true);setError('');setMissing(false);
    try {
      const result = await ledgerApi(requestRef.current,token).get(params.id);
      if (mounted.current && current === generation.current) setEntry(result);
    } catch (error) {
      if (mounted.current && current === generation.current) {
        setEntry(null);setMissing((error as {status?:number}).status===404);
        setError(error instanceof Error ? error.message : '기록을 불러오지 못했어요.');
      }
    } finally {if (mounted.current && current === generation.current) setLoading(false);}
  },[editing,params.id,token]);
  useEffect(()=>{reload();return()=>{++generation.current;};},[reload]);
  const initial:LedgerDraft = entry ? {...entry,amount:String(entry.amount),expectedRevision:entry.revision} : {id:draftId,expectedRevision:0,kind:params.kind==='income'?'income':'expense',amount:'',category:'',date:draftDate,title:'',memo:''};
  async function mutate(action:()=>Promise<unknown>,message:string,month:string) {
    setSaving(true);
    try {await action();if(mounted.current)setCompletion({message,month});}
    finally {if(mounted.current)setSaving(false);}
  }
  useEffect(()=>{if(completion&&!saving){toast(completion.message);router.replace({pathname:'/ledger',params:{month:completion.month}});}},[completion,saving,toast,router]);
  return <LedgerLayout compact>
    <Banner message={error} onRetry={missing?undefined:reload}/>
    {missing&&<Button variant="ghost" onPress={()=>router.replace('/ledger')}>가계부로 돌아가기</Button>}
    {loading?<Loading label="기록을 불러오고 있어요"/>:(!editing||entry)&&<LedgerForm key={`${entry?.id||draftId}:${entry?.revision||0}`} initial={initial}
      onSave={async value=>{if(!token)throw Error('다시 로그인해 주세요.');await mutate(()=>ledgerApi(requestRef.current,token).save(value),editing?'가계부 내역을 수정했어요.':'가계부에 기록했어요.',value.date.slice(0,7));}}
      onDelete={entry?async()=>{if(!token)throw Error('다시 로그인해 주세요.');await mutate(()=>ledgerApi(requestRef.current,token).remove(entry),'가계부 내역을 삭제했어요.',entry.date.slice(0,7));}:undefined}
      onReload={editing?reload:()=>router.replace({pathname:'/ledger/[id]',params:{id:draftId}})}/>}
  </LedgerLayout>;
}
