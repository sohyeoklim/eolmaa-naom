import React,{useEffect,useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {callAuthApi} from '../../../shared/api/client';
import Button from '../../../shared/components/ui/Button';
import Sheet from '../../../shared/components/ui/Sheet';
import {colors,layout,radius,spacing,textStyles} from '../../../shared/theme/tokens';

const labels={terms:'서비스 이용약관',privacy:'개인정보 수집·이용',optional_profile:'선택 프로필 정보 수집·이용'};
function Check({label,checked,disabled,onPress,strong=false}){
 return <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{checked,disabled}} disabled={disabled} onPress={onPress} style={[s.check,strong&&s.all]}>
  <Ionicons name={checked?'checkbox':'square-outline'} size={layout.iconLarge} color={disabled?colors.textSecondary:checked?colors.positive:colors.textSecondary}/>
  <Text style={[textStyles.body,s.grow,strong&&textStyles.label]}>{label}</Text>
 </Pressable>;
}
export default function SignupConsent({onChange,disabled=false}){
 const [policy,setPolicy]=useState(null),[error,setError]=useState(''),[selected,setSelected]=useState({}),[age,setAge]=useState(false),[attempt,setAttempt]=useState(0),[opened,setOpened]=useState(null);
 useEffect(()=>{let active=true;setPolicy(null);setError('');setSelected({});setAge(false);setOpened(null);
  callAuthApi('/api/service/legal',null).then(data=>{if(active)setPolicy(data);},failure=>{if(active)setError(failure?.message||'약관을 불러오지 못했어요. 다시 시도해 주세요.');});return()=>{active=false;};
 },[attempt]);
 const docs=policy?.documents||[];
 const available=!!policy?.registrationReady&&docs.some(d=>d.type==='terms')&&docs.some(d=>d.type==='privacy')&&docs.every(d=>typeof d.body==='string'&&d.body.trim());
 const loadError=error||(policy?.registrationReady&&!available?'약관 내용을 모두 불러오지 못했어요. 다시 시도해 주세요.':'');
 const required=docs.filter(d=>d.required||d.type==='terms'||d.type==='privacy');
 const requiredAccepted=available&&required.every(d=>selected[d.id])&&age;
 useEffect(()=>{
  onChange({consents:docs.map(d=>({documentId:d.id,accepted:available&&!!selected[d.id]})),ageConfirmed:age,
   ready:!!requiredAccepted,optionalAvailable:available&&docs.some(d=>d.type==='optional_profile'),optionalAccepted:available&&docs.some(d=>d.type==='optional_profile'&&selected[d.id])});
 },[policy,selected,age,onChange,available,requiredAccepted]);
 const blocked=disabled||!available;
 const reload=()=>{setPolicy(null);setSelected({});setAge(false);setOpened(null);setAttempt(n=>n+1);};
 function agreeOpened(){if(blocked||!opened)return;setSelected(current=>({...current,[opened.id]:true}));setOpened(null);}
 return <View style={s.card}>
  <Text accessibilityRole="header" style={textStyles.label}>가입 약관 확인</Text>
  <Text style={textStyles.secondary}>약관은 보기에서 확인할 수 있어요. 필수 항목에 동의하면 가입할 수 있어요.</Text>
  {loadError?<><Text accessibilityRole="alert" style={s.error}>{loadError}</Text><Button variant="ghost" disabled={disabled} onPress={reload}>다시 불러오기</Button></>:!policy?<Text style={textStyles.secondary}>약관을 불러오고 있어요…</Text>:<>
   {!available&&<Text accessibilityRole="alert" style={s.notice}>가입용 문서의 게시를 준비하고 있어요. 아래에서 본문을 미리 읽을 수 있으며, 게시가 완료되면 동의하고 가입할 수 있어요.</Text>}
   {docs.some(d=>d.testDocument)&&<Text style={s.notice}>개발 환경의 테스트 안내입니다. 정식 문서 동의로 전환되지 않습니다.</Text>}
   <Check label="필수 항목 모두 동의" checked={!!requiredAccepted} disabled={blocked} strong onPress={()=>{const accept=!requiredAccepted;setSelected(current=>({...current,...Object.fromEntries(required.map(d=>[d.id,accept]))}));setAge(accept);}}/>
   <View style={s.items}>
    <Check label="[필수] 만 14세 이상이에요" checked={age} disabled={blocked} onPress={()=>setAge(value=>!value)}/>
    {docs.map(d=><View key={d.id} style={s.document}>
     <View style={s.grow}><Check label={`${d.required||d.type==='terms'||d.type==='privacy'?'[필수]':'[선택]'} ${labels[d.type]||d.title}`} checked={!!selected[d.id]} disabled={blocked} onPress={()=>setSelected(current=>({...current,[d.id]:!current[d.id]}))}/></View>
     <Pressable accessibilityRole="button" accessibilityLabel={`${d.title} 본문 보기`} onPress={()=>setOpened(d)} style={s.view}><Text style={s.link}>보기</Text><Ionicons name="chevron-forward-outline" size={layout.iconSmall} color={colors.positive}/></Pressable>
    </View>)}
   </View>
   {!!docs.some(d=>d.type==='optional_profile')&&<Text style={textStyles.secondary}>선택 정보에 동의하지 않아도 가입과 기본 기능을 이용할 수 있어요.</Text>}
  </>}
  <Sheet visible={!!opened} title={opened?.title||'가입 문서'} onClose={()=>setOpened(null)} size="large">
   {opened&&<>
    <Text style={textStyles.secondary}>버전 {opened.version}{opened.effectiveAt?` · 시행 ${new Date(opened.effectiveAt).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})}`:''}</Text>
    {!opened.published&&!opened.testDocument&&<Text style={s.notice}>게시 전 문서입니다. 본문 열람만 가능하며 아직 가입 동의를 받을 수 없어요.</Text>}
    <ScrollView style={s.reader} contentContainerStyle={s.readerContent} keyboardShouldPersistTaps="handled"><Text selectable style={textStyles.body}>{opened.body||'문서 본문을 불러오지 못했어요. 닫은 뒤 약관을 다시 불러와 주세요.'}</Text></ScrollView>
    {available&&<Button disabled={disabled} onPress={agreeOpened}>내용을 확인하고 동의</Button>}
   </>}
  </Sheet>
 </View>;
}
const s=StyleSheet.create({card:{marginVertical:spacing.md,gap:spacing.md,padding:spacing.lg,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,backgroundColor:colors.background},
 check:{minHeight:layout.touch,flexDirection:'row',alignItems:'center',gap:spacing.sm,paddingVertical:spacing.sm},all:{paddingHorizontal:spacing.md,borderRadius:radius.button,backgroundColor:colors.primarySoft},
 grow:{flex:1,minWidth:0},items:{gap:spacing.xs},document:{flexDirection:'row',alignItems:'center',gap:spacing.sm},
 view:{minHeight:layout.touch,paddingHorizontal:spacing.sm,flexDirection:'row',alignItems:'center',gap:spacing.xs},link:{...textStyles.label,color:colors.positive},
 notice:{...textStyles.secondary,padding:spacing.md,borderRadius:radius.button,backgroundColor:colors.surface},error:{...textStyles.body,color:colors.error},reader:{flex:1,minHeight:0},readerContent:{paddingBottom:spacing.lg}});
