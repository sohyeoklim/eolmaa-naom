import {useCallback,useEffect,useRef,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import { useAuth } from './AuthProvider';
import {callAuthApi} from '../../../shared/api/client';
export function useService(path,publicAccess=false){
 const {session,requestAccount}=useAuth(),api=useRef(requestAccount);api.current=requestAccount;
 const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),epoch=useRef(0),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;epoch.current++;};},[]);
 const reload=useCallback(async()=>{const run=++epoch.current;if(!path)return;setLoading(true);setError('');try{const next=await(publicAccess?callAuthApi(path,null):api.current(path));if(active.current&&epoch.current===run)setData(next);return next;}catch(e){if(active.current&&epoch.current===run)setError(e.message);return null;}finally{if(active.current&&epoch.current===run)setLoading(false);}},[path,publicAccess,session?.token]);
 useFocusEffect(useCallback(()=>{setData(null);reload();return()=>{epoch.current++;};},[reload]));
 return {data,error,loading,reload,setData};
}
