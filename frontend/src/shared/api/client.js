import { Platform } from 'react-native';
import { isAllowedApiAddress } from '../utils/api-address';

export const API_URL=(process.env.EXPO_PUBLIC_API_URL||(Platform.OS==='android'?'http://10.0.2.2:8080':'http://127.0.0.1:8080')).replace(/\/$/,'');

function connectionError(code,message,method,path){
  if(typeof __DEV__!=='undefined'&&__DEV__){
    let server='invalid';try{server=new URL(API_URL).origin;}catch{}
    // No credentials, request bodies, tokens, query strings or native exception details.
    console.warn('[얼마 나옴 API 연결]',{code,method,server,operation:path==='/api/auth/login'?'login':path==='/api/auth/register'?'register':'request'});
  }
  return Object.assign(Error(message),{code});
}

/** @param {string} path @param {unknown} body @param {string} [token] */
export async function callAuthApi(path,body,token) {
  const method=body===null?'GET':'POST';
  if(!isAllowedApiAddress(API_URL,typeof __DEV__!=='undefined'&&__DEV__))throw connectionError('API_ADDRESS_INVALID','서버 주소는 HTTPS를 사용해야 합니다. 개발 중에는 같은 Wi-Fi의 사설 IP도 사용할 수 있어요.',method,path);
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
  let response;
  try {
    response=await fetch(API_URL+path,{cache:'no-store',signal:controller.signal,method,
      headers:{...(body===null?{}:{'Content-Type':'application/json'}),...(token?{Authorization:`Bearer ${token}`}:{})},
      ...(body===null?{}:{body:JSON.stringify(body)})});
  }catch(error){throw error.name==='AbortError'
    ?connectionError('API_TIMEOUT','응답 시간이 길어졌어요. 다시 시도해 주세요.',method,path)
    :connectionError('API_NETWORK_ERROR','서버 연결을 확인하고 다시 시도해 주세요.',method,path);}
  finally{clearTimeout(timeout);}
  if(!response.ok){
    const messages={400:'입력한 내용을 확인해 주세요.',401:'로그인 정보가 올바르지 않거나 만료되었습니다.',403:'이 모임은 총무만 변경할 수 있어요.',404:'초대 또는 모임을 찾을 수 없어요.',409:path==='/api/auth/register'?'이미 가입된 이메일입니다.':'기록이나 초대 상태가 바뀌었어요. 새로고침 후 다시 확인해 주세요.',429:'요청이 많아요. 잠시 후 다시 시도해 주세요.',503:'서비스를 잠시 사용할 수 없어요. 다시 시도해 주세요.'};
    let message=messages[response.status]||'서버 요청에 실패했습니다. 다시 시도해 주세요.',code;
    if(path.startsWith('/api/service/')||path.startsWith('/api/auth/')||path.startsWith('/api/member-friends')||path.startsWith('/api/expense-categories')||path.startsWith('/api/ledger/')||path==='/api/account-data'){
      try{const detail=await response.json();if(typeof detail.message==='string'&&detail.message.length<=250)message=detail.message;if(typeof detail.code==='string'&&/^[A-Z_]{1,80}$/.test(detail.code))code=detail.code;}catch{}
    }
    throw Object.assign(Error(message),{status:response.status,...(code?{code}:{})});
  }
  if(response.status===204)return null;
  try{return await response.json();}
  catch{throw connectionError('API_RESPONSE_INVALID','서버 응답을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',method,path);}
}
