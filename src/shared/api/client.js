import { Platform } from 'react-native';
import { isAllowedApiAddress } from '../utils/api-address';

export const API_URL=(process.env.EXPO_PUBLIC_API_URL||(Platform.OS==='android'?'http://10.0.2.2:8080':'http://127.0.0.1:8080')).replace(/\/$/,'');

/** @param {string} path @param {unknown} body @param {string} [token] */
export async function callAuthApi(path,body,token) {
  if(!isAllowedApiAddress(API_URL,typeof __DEV__!=='undefined'&&__DEV__))throw Error('서버 주소는 HTTPS를 사용해야 합니다. 개발 중에는 같은 Wi-Fi의 사설 IP도 사용할 수 있어요.');
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
  let response;
  try {
    response=await fetch(API_URL+path,{cache:'no-store',signal:controller.signal,method:body===null?'GET':'POST',
      headers:{...(body===null?{}:{'Content-Type':'application/json'}),...(token?{Authorization:`Bearer ${token}`}:{})},
      ...(body===null?{}:{body:JSON.stringify(body)})});
  }catch(error){throw Error(error.name==='AbortError'?'응답 시간이 길어졌어요. 다시 시도해 주세요.':'서버 연결을 확인하고 다시 시도해 주세요.');}
  finally{clearTimeout(timeout);}
  if(!response.ok){
    const messages={400:'입력한 내용을 확인해 주세요.',401:'로그인 정보가 올바르지 않거나 만료되었습니다.',403:'이 모임은 총무만 변경할 수 있어요.',404:'초대 또는 모임을 찾을 수 없어요.',409:path==='/api/auth/register'?'이미 가입된 이메일입니다.':'기록이나 초대 상태가 바뀌었어요. 새로고침 후 다시 확인해 주세요.',429:'요청이 많아요. 잠시 후 다시 시도해 주세요.',503:'서비스를 잠시 사용할 수 없어요. 다시 시도해 주세요.'};
    let message=messages[response.status]||'서버 요청에 실패했습니다. 다시 시도해 주세요.';
    if(path.startsWith('/api/service/')||path.startsWith('/api/auth/')||path==='/api/account-data'){
      try{const detail=await response.json();if(typeof detail.message==='string'&&detail.message.length<=250)message=detail.message;}catch{}
    }
    throw Object.assign(Error(message),{status:response.status});
  }
  return response.status===204?null:response.json();
}
