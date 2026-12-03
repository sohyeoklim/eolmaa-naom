import { colors as designColors, spacing as space, radius as radii, typography as type, layout as measures } from './theme/tokens';
import { InlineError, Loading } from './UX';
import { useToast } from './components/ui/ToastProvider';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppState, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Link,useFocusEffect } from 'expo-router';
import SignupConsent from './components/SignupConsent';
import Avatar from './components/ui/Avatar';
import {CalendarField} from './CalendarField';
import { Action, styles as s } from './ui';
import { API_URL, callAuthApi as callApi } from './auth-api';
import PasswordResetForm from './components/PasswordResetForm';
const {validBirthDate,BIRTH_DATE_MIN}=require('./calendar-dates');
const {isAtLeastFourteen}=require('./minimum-age');
const { PASSWORD_HINT, validSignupPassword, validPersonName, genderOptions, passwordConfirmationError } = require('./signup');
const { createSessionStore } = require('./auth-session-store');
const { verifySession } = require('./auth-session-verification');

const nativeSessionStorage = {
  getItem: key => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  removeItem: key => SecureStore.deleteItemAsync(key),
};
const { save: storeSession, load: loadSession, clear: clearSession } = createSessionStore({
  apiUrl: API_URL,
  getStorage: () => Platform.OS === 'web' ? globalThis.sessionStorage : nativeSessionStorage,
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
          loadSession,
          fetchUser: token => callApi('/api/auth/me', null, token),
          isCurrent: () => active && epoch === authEpoch.current,
          onVerified: next => { currentSession.current=next;setSession(next); },
          onUnauthorized: async () => {
            currentSession.current=null;setSession(null);
            showToast('로그인이 만료됐어요. 다시 로그인해 주세요.','error');
            sessionWrites.current=sessionWrites.current.catch(()=>{}).then(clearSession);
            await sessionWrites.current.catch(()=>{});
          },
          onUnavailable: () => showToast('로그인 상태를 확인하지 못했어요. 서버 연결을 확인해 주세요.','error'),
        });
      } finally { if (active && epoch===authEpoch.current) setRestoring(false); }
    };
    verify();
    const listener=AppState.addEventListener('change',state=>{if(state==='active'){if(!currentSession.current)setRestoring(true);verify();}});
    return () => { active = false; listener.remove(); };
  }, [showToast]);
  async function acceptSession(result) {
    ++authEpoch.current;
    sessionWrites.current=sessionWrites.current.catch(()=>{}).then(()=>storeSession(result.accessToken));
    await sessionWrites.current;
    currentSession.current={ token: result.accessToken, user: result.user };
    setSession(currentSession.current);
    setRestoring(false);
  }
  async function endSession(expectedToken=currentSession.current?.token, {accountDeleted=false}={}) {
    if(currentSession.current?.token!==expectedToken)return;
    ++authEpoch.current;
    const token=currentSession.current?.token;
    sessionWrites.current=sessionWrites.current.catch(()=>{}).then(clearSession);
    await sessionWrites.current;
    if (currentSession.current?.token!==token) return;
    ++authEpoch.current;
    currentSession.current=null;
    setSession(null);
    if(accountDeleted){showToast('회원 탈퇴가 완료됐어요.');return;}
    try {
      if(token) await callApi('/api/auth/logout', {}, token);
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
        sessionWrites.current=sessionWrites.current.catch(()=>{}).then(clearSession);
        await sessionWrites.current;
      }
      throw error;
    }
  }
  async function updateProfile(fullName, nickname, birthDate, gender) {
    const token=currentSession.current?.token;
    const user = await requestAccount('/api/auth/me', { fullName:fullName.trim()||null, nickname, birthDate: birthDate || null, gender: gender || null },token);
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

function Field({ label, value, setValue, secret, email, placeholder, error }) {
  const [focused,setFocused]=useState(false);
  return <View><Text style={s.label}>{label}</Text><TextInput
    accessibilityLabel={label} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={[s.input,focused&&{borderColor:designColors.primary},error&&{borderColor:designColors.error}]} value={value} onChangeText={setValue}
    secureTextEntry={secret} autoCapitalize="none" autoCorrect={false} placeholder={placeholder}
    keyboardType={email ? 'email-address' : 'default'} /><InlineError>{error}</InlineError></View>;
}

function BirthDateField({value,onChange,error}) {
  return <CalendarField label="생년월일 (선택)" value={value} onChange={onChange} minDate={BIRTH_DATE_MIN} maxDate={new Date().toISOString().slice(0,10)} allowClear yearSelection placeholder="생년월일 선택" error={error}/>;
}

function GenderField({ value, onChange }) {
  return <View>
    <Text style={s.label}>성별 (선택)</Text>
    <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="성별 (선택)">
      {genderOptions.map(option => <TouchableOpacity key={option.value} accessibilityRole="radio"
        accessibilityState={{ checked: value === option.value }} onPress={() => onChange(value===option.value?'':option.value)}
        style={[s.chip, value === option.value && s.on]}>
        <Text style={[s.chipText, value === option.value && s.onText]}>{value === option.value ? '✓ ' : ''}{option.label}</Text>
      </TouchableOpacity>)}
    </View>
    <Text style={s.hint}>선택은 자유예요. 선택한 항목을 다시 누르면 해제돼요.</Text>
  </View>;
}

/** 이메일 간편가입과 로그인을 제공한다. */
export default function AuthScreen({ onLoginComplete, disabled = false, initialMode = 'login',profileOnly=false }) {
  const { session, restoring, acceptSession, endSession, updateProfile } = useAuth();
  const showToast = useToast();
  const fail = message => showToast(message, 'error');
  const [submitted,setSubmitted]=useState(false);
  const [retryAction,setRetryAction]=useState(null);
  const [busyAction,setBusyAction]=useState('');
  const [register, setRegister] = useState(initialMode === 'signup');
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [nickname, setNickname] = useState('');
  const [fullName,setFullName]=useState('');
  const [passwordConfirmation,setPasswordConfirmation]=useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('');
  const [editingProfile,setEditingProfile]=useState(profileOnly);
  const [consent,setConsent]=useState({consents:[],ready:false,ageConfirmed:false,optionalAvailable:false,optionalAccepted:false});
  const [resetting,setResetting]=useState(false);
  useFocusEffect(React.useCallback(()=>{setEditingProfile(profileOnly);},[profileOnly]));
  const [requestBusy, setBusy] = useState(false);
  const busy=requestBusy||disabled;
  useEffect(() => {
    if (session?.user) {
      setFullName(session.user.fullName || '');
      setNickname(session.user.nickname || '');
      setBirthDate(session.user.birthDate || '');
      setGender(session.user.gender || '');
    } else {
      setFullName('');
      setNickname('');
      setBirthDate('');
      setGender('');
    }
  }, [session?.user?.id, session?.user?.fullName, session?.user?.nickname, session?.user?.birthDate, session?.user?.gender]);

  async function finish(result) {
    await acceptSession(result);
    setPassword(''); setPasswordConfirmation('');
    showToast(register ? '회원가입을 완료했어요.' : '로그인했어요.');
    onLoginComplete?.();
  }
  async function localLogin() {
    if(busy)return;setSubmitted(true);setRetryAction(null);setBusyAction('login');
    if (!email.trim()) return fail('이메일을 입력해 주세요.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return fail('올바른 이메일 주소를 입력해 주세요.');
    if (!password) return fail('비밀번호를 입력해 주세요.');
    if (register && !validSignupPassword(password)) return fail(PASSWORD_HINT);
    if (register && passwordConfirmationError(password,passwordConfirmation)) return fail(passwordConfirmationError(password,passwordConfirmation));
    if (register && !validPersonName(fullName)) return fail('성명은 1~50자로 입력해 주세요.');
    if (register && !validPersonName(nickname)) return fail('별명은 1~50자로 입력해 주세요.');
    if (register && !validBirthDate(birthDate)) return fail('올바른 생년월일을 선택해 주세요.');
    if(register&&!isAtLeastFourteen(birthDate))return fail('만 14세 이상만 가입할 수 있어요.');
    if(register&&!consent.ready)return fail('필수 약관 동의와 가입 안내를 확인해 주세요.');
    if(register&&(birthDate||gender)&&!consent.optionalAccepted)return fail('선택 프로필 정보 수집에 동의하거나 생년월일·성별을 비워 주세요.');
    setBusy(true);
    try {
      const result = await callApi(register ? '/api/auth/register' : '/api/auth/login',
        register ? { email, password, fullName, nickname, birthDate: birthDate || null, gender: gender || null,consents:consent.consents,ageConfirmed:consent.ageConfirmed } : { email, password });
      await finish(result);
    } catch (error) { fail(error.status ? error.message : '연결을 확인하고 다시 시도해 주세요.');setRetryAction('localLogin'); }
    finally { setBusy(false); }
  }
  async function logout() {
    if(busy)return;setRetryAction(null);setBusyAction('logout');
    setBusy(true);
    try { await endSession(); }
    catch { fail('이 기기에 저장된 로그인 상태를 지우지 못했어요.');setRetryAction('logout'); }
    finally { setBusy(false); }
  }
  async function saveProfile() {
    if(busy)return;setSubmitted(true);setRetryAction(null);setBusyAction('profile');
    if ((fullName.trim()||session.user.fullName)&&!validPersonName(fullName)) return fail('성명은 1~50자로 입력해 주세요.');
    if (!validPersonName(nickname)) return fail('별명은 1~50자로 입력해 주세요.');
    if (!validBirthDate(birthDate)) return fail('올바른 생년월일을 선택해 주세요.');
    if(!isAtLeastFourteen(birthDate))return fail('만 14세 미만의 생년월일은 저장할 수 없어요.');
    setBusy(true);
    try { await updateProfile(fullName, nickname, birthDate, gender); setEditingProfile(false);showToast('내 정보를 저장했어요.'); }
    catch (error) { fail(error.status ? error.message : '내 정보를 저장하지 못했어요.');setRetryAction('saveProfile'); }
    finally { setBusy(false); }
  }

  return <View style={s.page}>
    {!profileOnly&&<><Text style={s.hero}>{!session && register ? '딱 필요한 정보로,\n간편하게 가입해요' : '정총무 계정'}</Text>
    <Text style={s.subtitle}>{!session && register ? '성명 · 별명 · 이메일 · 비밀번호로 간편가입! 생년월일과 성별은 선택이에요.' : session ? '내 계정의 모임과 지출을 서버에 저장해요. 모임에서는 별명을 사용해요.' : '간편가입 후 로그인하면 나만의 모임·지출·정산을 사용할 수 있어요.'}</Text></>}
    {!busy&&retryAction&&<Action quiet onPress={()=>({localLogin,logout,saveProfile}[retryAction]())}>다시 시도</Action>}
    {restoring ? <Loading label="로그인 상태를 확인하고 있어요…" variant="form"/> : session ? <>
      {!editingProfile&&<View style={s.card}>
        <View style={s.row}><Avatar name={session.user.nickname}/><View style={s.grow}><Text style={s.title}>{session.user.nickname}</Text><Text style={s.hint}>{session.user.email}</Text></View></View>
        <Action quiet disabled={busy} onPress={()=>{setFullName(session.user.fullName||'');setNickname(session.user.nickname||'');setBirthDate(session.user.birthDate||'');setGender(session.user.gender||'');setSubmitted(false);setRetryAction(null);setEditingProfile(true);}}>내 정보 수정</Action>
      </View>}
      {editingProfile&&<View style={s.card}>
        <Text style={s.title}>내 정보</Text>
        <Field label="성명" value={fullName} setValue={setFullName} error={submitted&&(fullName.trim()||session.user.fullName)&&!validPersonName(fullName)?"성명은 1~50자로 입력해 주세요.":""}/>
        <Field label="별명" value={nickname} setValue={setNickname} error={submitted&&!validPersonName(nickname)?"별명은 1~50자로 입력해 주세요.":""} />
        <BirthDateField value={birthDate} onChange={setBirthDate} error={submitted&&!validBirthDate(birthDate)?'올바른 생년월일을 선택해 주세요.':''}/>
        <Text style={s.hint}>생년월일은 선택 항목이며, 저장한 후에도 수정하거나 지울 수 있어요.</Text>
        <GenderField value={gender} onChange={setGender}/>
        <Action disabled={busy} busy={busy&&busyAction==='profile'} onPress={saveProfile}>{busy&&busyAction==='profile'?'저장 중…':'내 정보 저장'}</Action>
        <Action quiet disabled={busy} onPress={()=>{setFullName(session.user.fullName||'');setNickname(session.user.nickname||'');setBirthDate(session.user.birthDate||'');setGender(session.user.gender||'');setSubmitted(false);setRetryAction(null);setEditingProfile(false);}}>수정 취소</Action>
      </View>}
      {!profileOnly&&<Action quiet disabled={busy} busy={busy&&busyAction==='logout'} onPress={logout}>{busy&&busyAction==='logout'?'로그아웃 중…':'로그아웃'}</Action>}
    </> : resetting ? <PasswordResetForm initialEmail={email} disabled={busy} onCancel={()=>setResetting(false)} onComplete={()=>setResetting(false)}/> : <>
      <View style={s.card}>
        {register && <Text style={s.tag}>빠르고 간편한 가입</Text>}
        <Text style={s.title}>{register ? '이메일로 간편가입' : '이메일로 로그인'}</Text>
        {register && <><Field label="성명" value={fullName} setValue={setFullName} error={submitted&&!validPersonName(fullName)?"성명은 1~50자로 입력해 주세요.":""}/><Field label="별명" value={nickname} setValue={setNickname} error={submitted&&!validPersonName(nickname)?"별명은 1~50자로 입력해 주세요.":""} /></>}
        <Field label="이메일" value={email} setValue={setEmail} email error={submitted&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())?"올바른 이메일 주소를 입력해 주세요.":""} />
        <Field label="비밀번호" value={password} setValue={setPassword} secret error={submitted&&(!password||(register&&!validSignupPassword(password)))?(register?PASSWORD_HINT:"비밀번호를 입력해 주세요."):""} />
        {register&&<><Field label="비밀번호 확인" value={passwordConfirmation} setValue={setPasswordConfirmation} secret error={submitted||passwordConfirmation?passwordConfirmationError(password,passwordConfirmation):''}/>{passwordConfirmation&&validSignupPassword(password)&&!passwordConfirmationError(password,passwordConfirmation)?<Text style={s.check}>비밀번호가 일치해요.</Text>:null}</>}
        {register && consent.optionalAvailable&&<>
          <Text style={s.hint}>{PASSWORD_HINT}</Text>
          <View style={s.rule}/>
          <Text style={s.label}>선택 정보 · 건너뛰어도 괜찮아요</Text>
          <BirthDateField value={birthDate} onChange={setBirthDate} error={submitted&&!validBirthDate(birthDate)?'올바른 생년월일을 선택해 주세요.':''}/>
          <GenderField value={gender} onChange={setGender}/>
        </>}
        {register&&<SignupConsent onChange={setConsent} disabled={busy}/>}
        <Action disabled={busy} busy={busy&&busyAction==='login'} onPress={localLogin}>{busy&&busyAction==='login'?'처리 중…':register ? '간편가입하고 시작하기' : '로그인'}</Action>
        {!register&&<Action quiet disabled={busy} onPress={()=>{setPassword('');setPasswordConfirmation('');setRetryAction(null);setResetting(true);}}>비밀번호를 잊으셨나요?</Action>}
        <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => { setSubmitted(false);setRetryAction(null);setRegister(!register);setPasswordConfirmation(''); }}>
          <Text style={s.link}>{register ? '이미 계정이 있나요? 로그인' : '처음이신가요? 간편가입'}</Text>
        </TouchableOpacity>
      </View>
      <Link href="/legal/terms" style={s.link}>서비스 이용약관</Link><Link href="/legal/privacy" style={s.link}>개인정보 처리방침</Link>
    </>}
  </View>;
}
