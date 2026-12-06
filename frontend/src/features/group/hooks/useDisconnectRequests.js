import React from 'react';
import { AppState } from 'react-native';
import { useAuth } from '../../user/hooks/AuthProvider';
import { useAccount } from '../../account/hooks/AccountProvider';
import { groupDisconnectApi } from '../api/disconnect-requests';

export function useDisconnectRequests(groupId, visible) {
  const auth=useAuth(), account=useAccount();
  const key=`${auth.session?.token || ''}:${groupId}`;
  const live=React.useRef(null), epoch=React.useRef(0), operation=React.useRef(null);
  const mounted=React.useRef(true);
  const [state,setState]=React.useState(null);
  live.current={key,auth,account,visible};
  React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const current=state?.key===key?state:{data:null,error:'',loading:false,busy:false};
  const update=React.useCallback(patch=>{
    if(mounted.current&&live.current.key===key)setState(previous=>({...((previous?.key===key&&previous)||{data:null,error:'',loading:false,busy:false}),key,...patch}));
  },[key]);
  const reload=React.useCallback(async()=>{
    if(!groupId||!live.current.visible||!live.current.auth.session)return null;
    const run=++epoch.current, token=live.current.auth.session.token;
    update({loading:true,error:''});
    try {
      const data=await groupDisconnectApi(live.current.auth.requestAccount,groupId,token).list();
      if(!Array.isArray(data.requests)||!['owner','member'].includes(data.role))throw Error();
      if(run===epoch.current&&live.current.key===key)update({data,error:''});
      return data;
    }catch(error){
      if(run===epoch.current&&live.current.key===key)update({error:'연결 해제 요청 상태를 불러오지 못했어요. 다시 확인해 주세요.',...([401,403,404].includes(error.status)?{data:null}:{})});
      return null;
    }finally{if(run===epoch.current&&live.current.key===key)update({loading:false});}
  },[groupId,key,update]);
  React.useEffect(()=>{
    if(!visible||!groupId)return;
    reload();
    const timer=setInterval(()=>{if(AppState.currentState!=='background'&&AppState.currentState!=='inactive')reload();},15000);
    const listener=AppState.addEventListener('change',value=>{if(value==='active')reload();});
    return()=>{++epoch.current;clearInterval(timer);listener.remove();};
  },[visible,groupId,reload]);
  const act=async(action)=>{
    if(operation.current)throw Error('이전 요청을 처리하고 있어요. 잠시 후 다시 시도해 주세요.');
    const marker={key},token=live.current.auth.session?.token;
    if(!token)throw Error('다시 로그인해 주세요.');
    operation.current=marker;update({busy:true,error:''});
    try {
      const result=await action(groupDisconnectApi(live.current.auth.requestAccount,groupId,token));
      if(live.current.key!==key)throw Error('로그인 계정이 변경됐어요.');
      await Promise.all([reload(),live.current.account.refreshSharing(),live.current.account.refreshNotifications()]);
      if(live.current.key!==key||!mounted.current)throw Error('화면 또는 로그인 계정이 변경됐어요.');
      return result;
    }finally{if(operation.current===marker){operation.current=null;update({busy:false});}}
  };
  return {...current,reload,request:()=>act(api=>api.request()),decide:(id,approve)=>act(api=>api.decide(id,approve))};
}
