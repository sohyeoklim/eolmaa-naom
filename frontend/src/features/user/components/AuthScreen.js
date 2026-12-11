import { colors as designColors, spacing as space, radius as radii, typography as type, layout as measures } from '../../../shared/theme/tokens';
import { InlineError, Loading } from '../../../shared/components/feedback';
import { useToast } from '../../../shared/components/ui/ToastProvider';
import React, { useEffect, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Link,useFocusEffect } from 'expo-router';
import SignupConsent from './SignupConsent';
import Avatar from '../../../shared/components/ui/Avatar';
import {CalendarField} from '../../../shared/components/CalendarField';
import { Action, styles as s } from '../../../shared/components/form-ui';
import { loginAccount, registerAccount } from '../api/auth';
import PasswordResetForm from './PasswordResetForm';
const {validBirthDate,BIRTH_DATE_MIN}=require('../../../shared/utils/calendar-dates');
const {isAtLeastFourteen}=require('../utils/minimum-age');
const { PASSWORD_HINT, validSignupPassword, validPersonName, genderOptions, passwordConfirmationError } = require('../utils/signup');
import { useAuth } from '../hooks/AuthProvider';

function Field({ label, value, setValue, secret, email, placeholder, error }) {
  const [focused,setFocused]=useState(false);
  return <View><Text style={s.label}>{label}</Text><TextInput
    accessibilityLabel={label} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={[s.input,focused&&{borderColor:designColors.primary},error&&{borderColor:designColors.error}]} value={value} onChangeText={setValue}
    secureTextEntry={secret} autoCapitalize="none" autoCorrect={false} placeholder={placeholder}
    keyboardType={email ? 'email-address' : 'default'} /><InlineError>{error}</InlineError></View>;
}

function BirthDateField({value,onChange,error}) {
  return <CalendarField label="생년월일 (선택)" value={value} onChange={onChange} minDate={BIRTH_DATE_MIN} maxDate={new Date().toISOString().slice(0,10)} allowClear yearSelection showToday={false} placeholder="생년월일 선택" error={error}/>;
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
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [fullName,setFullName]=useState('');
  const [passwordConfirmation,setPasswordConfirmation]=useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('');
  const [editingProfile,setEditingProfile]=useState(false);
  const [consent,setConsent]=useState({consents:[],ready:false,ageConfirmed:false,optionalAvailable:false,optionalAccepted:false});
  const [resetting,setResetting]=useState(false);
  useFocusEffect(React.useCallback(()=>{setEditingProfile(false);},[]));
  const [requestBusy, setBusy] = useState(false);
  const busy=requestBusy||disabled;
  useEffect(() => {
    if (session?.user) {
      setFullName(session.user.fullName || '');
      setBirthDate(session.user.birthDate || '');
      setGender(session.user.gender || '');
    } else {
      setFullName('');
      setBirthDate('');
      setGender('');
    }
  }, [session?.user?.id, session?.user?.fullName, session?.user?.birthDate, session?.user?.gender]);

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
    if (register && !validPersonName(fullName)) return fail('이름은 1~50자로 입력해 주세요.');
    if (register && !validBirthDate(birthDate)) return fail('올바른 생년월일을 선택해 주세요.');
    if(register&&!isAtLeastFourteen(birthDate))return fail('만 14세 이상만 가입할 수 있어요.');
    if(register&&!consent.ready)return fail('필수 약관 동의와 가입 안내를 확인해 주세요.');
    if(register&&(birthDate||gender)&&!consent.optionalAccepted)return fail('선택 프로필 정보 수집에 동의하거나 생년월일·성별을 비워 주세요.');
    setBusy(true);
    try {
      const result = await (register ? registerAccount : loginAccount)(
        register ? { email, password, fullName:fullName.trim(), birthDate: birthDate || null, gender: gender || null,consents:consent.consents,ageConfirmed:consent.ageConfirmed } : { email, password });
      await finish(result);
    } catch (error) { fail(error.status||error.code?.startsWith('API_') ? error.message : '로그인 처리에 실패했어요. 다시 시도해 주세요.');setRetryAction('localLogin'); }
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
    if (!validPersonName(fullName)) return fail('이름은 1~50자로 입력해 주세요.');
    if (!validBirthDate(birthDate)) return fail('올바른 생년월일을 선택해 주세요.');
    if(!isAtLeastFourteen(birthDate))return fail('만 14세 미만의 생년월일은 저장할 수 없어요.');
    setBusy(true);
    try { await updateProfile(fullName, birthDate, gender); setEditingProfile(false);showToast('내 정보를 저장했어요.'); }
    catch (error) { fail(error.status ? error.message : '내 정보를 저장하지 못했어요.');setRetryAction('saveProfile'); }
    finally { setBusy(false); }
  }

  return <View style={s.page}>
    {!profileOnly&&<><Text style={s.hero}>{!session&&resetting?'비밀번호 찾기':!session && register ? '딱 필요한 정보로,\n간편하게 가입해요' : session ? '얼마 나옴 계정' : '얼마 나옴 로그인'}</Text>
    {session&&<Text style={s.subtitle}>내 계정의 모임과 지출을 서버에 저장해요. 모임에서는 실명을 사용해요.</Text>}</>}
    {!busy&&retryAction&&<Action quiet onPress={()=>({localLogin,logout,saveProfile}[retryAction]())}>다시 시도</Action>}
    {restoring ? <Loading label="로그인 상태를 확인하고 있어요…" variant="form"/> : session ? <>
      {!editingProfile&&<View style={s.card}>
        <View style={s.row}><Avatar name={session.user.nickname}/><View style={s.grow}><Text style={s.title}>{session.user.nickname}</Text><Text style={s.hint}>{session.user.email}</Text></View></View>
        <Action quiet disabled={busy} onPress={()=>{setFullName(session.user.fullName||'');setBirthDate(session.user.birthDate||'');setGender(session.user.gender||'');setSubmitted(false);setRetryAction(null);setEditingProfile(true);}}>내 정보 수정</Action>
      </View>}
      {editingProfile&&<View style={s.card}>
        <Text style={s.title}>내 정보</Text>
        <Field label="이름" value={fullName} setValue={setFullName} error={submitted&&!validPersonName(fullName)?"이름은 1~50자로 입력해 주세요.":""}/>
        <Text style={s.hint}>친구와 모임에 표시할 이름을 입력해 주세요.</Text>
        <BirthDateField value={birthDate} onChange={setBirthDate} error={submitted&&!validBirthDate(birthDate)?'올바른 생년월일을 선택해 주세요.':''}/>
        <Text style={s.hint}>생년월일은 선택 항목이며, 저장한 후에도 수정하거나 지울 수 있어요.</Text>
        <GenderField value={gender} onChange={setGender}/>
        <Action disabled={busy} busy={busy&&busyAction==='profile'} onPress={saveProfile}>{busy&&busyAction==='profile'?'저장 중…':'내 정보 저장'}</Action>
        <Action quiet disabled={busy} onPress={()=>{setFullName(session.user.fullName||'');setBirthDate(session.user.birthDate||'');setGender(session.user.gender||'');setSubmitted(false);setRetryAction(null);setEditingProfile(false);}}>수정 취소</Action>
      </View>}
      {!profileOnly&&<Action quiet disabled={busy} busy={busy&&busyAction==='logout'} onPress={logout}>{busy&&busyAction==='logout'?'로그아웃 중…':'로그아웃'}</Action>}
    </> : resetting ? <PasswordResetForm initialEmail={email} disabled={busy} cancelLabel="로그인으로 돌아가기" onCancel={()=>setResetting(false)} onComplete={verifiedEmail=>{setEmail(verifiedEmail);setPassword('');setPasswordConfirmation('');setSubmitted(false);setRetryAction(null);setRegister(false);setResetting(false);}}/> : <>
      <View style={s.card}>
        {register && <Text style={s.tag}>빠르고 간편한 가입</Text>}
        <Text style={s.title}>{register ? '이메일로 간편가입' : '이메일로 로그인'}</Text>
        {register && <><Field label="이름" value={fullName} setValue={setFullName} error={submitted&&!validPersonName(fullName)?"이름은 1~50자로 입력해 주세요.":""}/><Text style={s.hint}>친구와 모임에 표시할 이름을 입력해 주세요.</Text></>}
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
        {!register&&<Action quiet disabled={busy} onPress={()=>{if(busy)return;setPassword('');setPasswordConfirmation('');setRetryAction(null);setSubmitted(false);setResetting(true);}}>비밀번호 찾기</Action>}
        <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => { setSubmitted(false);setRetryAction(null);setRegister(!register);setPasswordConfirmation(''); }}>
          <Text style={s.link}>{register ? '이미 계정이 있나요? 로그인' : '처음이신가요? 간편가입'}</Text>
        </TouchableOpacity>
      </View>
      <Link href="/legal/terms" style={s.link}>서비스 이용약관</Link><Link href="/legal/privacy" style={s.link}>개인정보 처리방침</Link>
    </>}
  </View>;
}
