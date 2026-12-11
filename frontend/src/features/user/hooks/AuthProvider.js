import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useToast } from '../../../shared/components/ui/ToastProvider';
import { API_URL, callAuthApi as callApi } from '../../../shared/api/client';
import { fetchCurrentUser, logoutAccount } from '../api/auth';
const { createSessionStore, SESSION_KEY } = require('../utils/auth-session-store');
const { verifySession } = require('../utils/auth-session-verification');
const nativeSessionStorage = {
  getItem: key => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  removeItem: key => SecureStore.deleteItemAsync(key),
};
const { save: storeSession, load: loadSession, clear: clearSession } = createSessionStore({
  apiUrl: API_URL,
  getStorage: () => Platform.OS === 'web' ? globalThis.localStorage : nativeSessionStorage,
  getLegacyStorage: () => Platform.OS === 'web' ? globalThis.sessionStorage : null,
});
const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const showToast = useToast();
  const [session, setSession] = useState(null);
  const currentSession = React.useRef(null);
  const sessionWrites = React.useRef(Promise.resolve());
  const authEpoch = React.useRef(0);
  const [restoring, setRestoring] = useState(true);
  useEffect(() => {
    let active = true;
    const verify = async () => {
      const epoch=++authEpoch.current;
      try {
        await verifySession({
          session: currentSession.current,
          preferStored:true,
          loadSession,
          fetchUser: fetchCurrentUser,
          isCurrent: () => active && epoch === authEpoch.current,
          onVerified: next => { currentSession.current=next;setSession(next); },
          onChecking: token=>{if(currentSession.current?.token!==token){currentSession.current=null;setSession(null);setRestoring(true);}},
          onMissing: ()=>{currentSession.current=null;setSession(null);},
          onUnauthorized: async token => {
            currentSession.current=null;setSession(null);
            showToast('로그인이 만료됐어요. 다시 로그인해 주세요.','error');
            sessionWrites.current=sessionWrites.current.catch(()=>{}).then(()=>clearSession(token));
            await sessionWrites.current.catch(()=>{});
          },
          onUnavailable: () => showToast('로그인 상태를 확인하지 못했어요. 서버 연결을 확인해 주세요.','error'),
        });
      } finally { if (active && epoch===authEpoch.current) setRestoring(false); }
    };
    verify();
    const listener=AppState.addEventListener('change',state=>{if(state==='active'){if(!currentSession.current)setRestoring(true);verify();}});
    const storageChanged=event=>{if(event.key===SESSION_KEY||event.key===null)verify();};
    if(Platform.OS==='web')globalThis.addEventListener?.('storage',storageChanged);
    return () => { active = false; listener.remove();if(Platform.OS==='web')globalThis.removeEventListener?.('storage',storageChanged); };
  }, [showToast]);
  async function acceptSession(result) {
    const epoch=++authEpoch.current;
    sessionWrites.current=sessionWrites.current.catch(()=>{}).then(()=>storeSession(result.accessToken));
    await sessionWrites.current;
    if(epoch!==authEpoch.current)return;
    currentSession.current={ token: result.accessToken, user: result.user };
    setSession(currentSession.current);
    setRestoring(false);
  }
  async function endSession(expectedToken=currentSession.current?.token, {accountDeleted=false}={}) {
    if(currentSession.current?.token!==expectedToken)return;
    ++authEpoch.current;
    const token=currentSession.current?.token;
    currentSession.current=null;
    setSession(null);
    sessionWrites.current=sessionWrites.current.catch(()=>{}).then(()=>clearSession(token));
    await sessionWrites.current.catch(()=>{});
    if(accountDeleted){showToast('회원 탈퇴가 완료됐어요.');return;}
    try {
      if(token) await logoutAccount(token);
      if(!currentSession.current)showToast('로그아웃했어요.');
    } catch { if(!currentSession.current)showToast('이 기기에서 로그아웃했어요. 서버 세션 종료는 확인하지 못했어요.','error'); }
  }
  async function requestAccount(path, body = null, expectedToken = session?.token) {
    const token=currentSession.current?.token;
    if(!token || token!==expectedToken) throw Error('로그인 세션이 변경되었어요.');
    try {
      const result=await callApi(path,body,token);
      if(currentSession.current?.token!==token) throw Error('계정이 변경되어 요청을 중단했어요.');
      return result;
    } catch(error) {
      if(error.status===401 && currentSession.current?.token===token) {
        ++authEpoch.current;
        currentSession.current=null;setSession(null);showToast('로그인이 만료됐어요. 다시 로그인해 주세요.','error');
        sessionWrites.current=sessionWrites.current.catch(()=>{}).then(()=>clearSession(token));
        await sessionWrites.current;
      }
      throw error;
    }
  }
  async function updateProfile(fullName, birthDate, gender) {
    const token=currentSession.current?.token;
    const user = await requestAccount('/api/auth/me', { fullName:fullName.trim(), birthDate: birthDate || null, gender: gender || null },token);
    if(currentSession.current?.token===token){currentSession.current={token,user};setSession(currentSession.current);}
  }
  async function confirmEmailVerification(challengeId,code) {
    const token=currentSession.current?.token;
    await requestAccount('/api/auth/email-verification/confirm',{challengeId,code},token);
    if(currentSession.current?.token===token){
      ++authEpoch.current;
      currentSession.current={...currentSession.current,user:{...currentSession.current.user,emailVerified:true}};
      setSession(currentSession.current);
    }
  }
  async function refreshUser(expectedToken=currentSession.current?.token) {
    const user=await requestAccount('/api/auth/me',null,expectedToken);
    if(currentSession.current?.token===expectedToken){
      ++authEpoch.current;currentSession.current={token:expectedToken,user};setSession(currentSession.current);
    }
  }
  return <AuthContext.Provider value={{ session, restoring, acceptSession, endSession, updateProfile, requestAccount, confirmEmailVerification, refreshUser }}>{children}</AuthContext.Provider>;
}
