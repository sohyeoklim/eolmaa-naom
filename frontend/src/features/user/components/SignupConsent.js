import React,{useEffect,useState} from 'react';
import {Text,TouchableOpacity,View} from 'react-native';
import {Link} from 'expo-router';
import {callAuthApi} from '../../../shared/api/client';
import { Button, s } from '../../../shared/components/workspace-ui';

export default function SignupConsent({onChange,disabled=false}){
 const [policy,setPolicy]=useState(null),[error,setError]=useState(''),[selected,setSelected]=useState({}),[age,setAge]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setError('');callAuthApi('/api/service/legal',null).then(data=>{if(active){setPolicy(data);setSelected({});setAge(false);}},e=>{if(active)setError(e.message);});return()=>{active=false;};},[attempt]);
 useEffect(()=>{const docs=policy?.documents||[];onChange({consents:docs.map(d=>({documentId:d.id,accepted:!!selected[d.id]})),ageConfirmed:age,ready:!!policy?.registrationReady&&docs.filter(d=>d.required).every(d=>selected[d.id])&&age,optionalAvailable:docs.some(d=>d.type==='optional_profile'),optionalAccepted:docs.some(d=>d.type==='optional_profile'&&selected[d.id])});},[policy,selected,age,onChange]);
 const docs=policy?.documents||[],needAge=true,all=docs.length>0&&docs.every(d=>selected[d.id])&&(!needAge||age);
 function check(label,checked,onPress){return <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{checked,disabled}} disabled={disabled} onPress={onPress} style={s.row}><Text style={s.body}>{checked?'☑':'☐'} {label}</Text></TouchableOpacity>;}
 return <View style={{marginVertical:12}}>
  <Text style={s.section}>약관 동의</Text>
  {docs.some(d=>d.testDocument)&&<Text style={s.warning}>개발 테스트용 문서로 가입할 수 있어요. 정식 운영 정책은 준비 중이며, 테스트용 이메일과 가명을 사용해 주세요.</Text>}
  {error?<><Text accessibilityRole="alert" style={s.warning}>{error}</Text><Button secondary onPress={()=>setAttempt(n=>n+1)}>약관 다시 불러오기</Button></>:!policy?<Text style={s.muted}>약관을 불러오고 있어요…</Text>:!policy.registrationReady?<Text style={s.warning}>운영자 정보와 약관을 확인 중이에요. 신규 가입은 준비가 끝나면 이용할 수 있어요. 기존 계정은 로그인할 수 있어요.</Text>:<>
  {check('전체 동의 (선택 항목 포함)',all,()=>{setSelected(Object.fromEntries(docs.map(d=>[d.id,!all])));setAge(!all);})}
  {docs.map(d=><View key={d.id}>{check(`${d.required?'[필수]':'[선택]'} ${d.title}`,!!selected[d.id],()=>setSelected({...selected,[d.id]:!selected[d.id]}))}<Link href={{pathname:'/legal/[type]',params:{type:d.type,version:d.version}}} style={s.link}>내용 보기 · {d.version}</Link></View>)}
  {needAge&&check('[필수] 만 14세 이상이에요',age,()=>setAge(!age))}
  <Text style={s.muted}>선택 정보에 동의하지 않아도 가입할 수 있어요. 마케팅 수신 기능은 운영하지 않아요.</Text></>}
 </View>;
}
