import React,{useState} from 'react';
import {Text,View} from 'react-native';
import {Button,s} from '../../../shared/components/workspace-ui';
import {Body,Result} from '../../../shared/components/service-ui';
import {useService} from '../../user/hooks/useService';
import {confirm} from '../../../shared/utils/workspace';
import {Field,LongField,Toggle} from './AdminFields';
const {operatorFields,operatorDraft,validateOperator,blockedWords}=require('../utils/admin-forms');

function OperatorForm({value,busy,mutate,onDirty}){
 const [draft,setDraft]=useState(()=>operatorDraft(value)),[error,setError]=useState('');
 const patch=(key,value)=>{setDraft(current=>({...current,[key]:value}));setError('');onDirty();};
 return <View style={s.card}><Text style={s.section}>운영 정보</Text><Body>확정한 정보만 작성해 주세요. 미정 항목은 비워 두고, 실제로 확인한 뒤 게시 승인을 선택하세요.</Body>
  {Object.entries(operatorFields).map(([key,title])=>['retentionDetails','processors','overseasTransfers','thirdParties','optionalProfilePurpose'].includes(key)?<LongField key={key} title={title} value={draft[key]} onChange={value=>patch(key,value)} disabled={busy}/>:<Field disabled={busy} key={key} label={title} value={draft[key]} onChangeText={value=>patch(key,value)}/>)}
  <Body>가입 대상은 만 14세 이상입니다. 선택 프로필의 목적이 미정이면 선택 정보 동의 문서를 게시하지 마세요.</Body>
  <Toggle title="운영 정책 확인 및 게시 승인" value={draft.publicationApproved} onChange={value=>patch('publicationApproved',value)} disabled={busy}/>
  <Body>게시 승인은 운영자가 정책을 적용한다는 뜻이며 전문 법률 검토 완료를 의미하지 않습니다.</Body>
  {!!error&&<Text accessibilityRole="alert" style={s.warning}>{error}</Text>}
  <Button busy={busy} onPress={()=>{const message=validateOperator(draft);if(message)return setError(message);mutate('/api/service/admin/configuration/operator',draft,'운영 정보를 저장했어요.');}}>운영 정보 저장</Button>
 </View>;
}
function ModerationForm({value,busy,mutate,onDirty}){
 const [text,setText]=useState(value.blockedWords.join('\n')),[error,setError]=useState('');
 const save=()=>{try{const words=blockedWords(text);const run=()=>mutate('/api/service/admin/configuration/moderation',{blockedWords:words},'표현 필터를 저장했어요.');if(!words.length&&value.blockedWords.length)confirm('표현 필터를 모두 지울까요?','저장된 금지 표현을 모두 제거해요.',run);else run();}catch(failure){setError(failure.message);}};
 return <View style={s.card}><Text style={s.section}>표현 필터</Text><Body>현재 저장된 목록을 불러왔어요. 한 줄에 하나씩 입력하며 새로 작성하는 모임·메모 등에 적용돼요.</Body>
  <LongField title="금지 표현" value={text} onChange={value=>{setText(value);setError('');onDirty();}} disabled={busy}/>
  {!!error&&<Text accessibilityRole="alert" style={s.warning}>{error}</Text>}<Button busy={busy} onPress={save}>표현 필터 저장</Button>
 </View>;
}
export default function AdminConfiguration({kind,busy,mutate,onDirty}){
 const state=useService(`/api/service/admin/configuration/${kind}`);
 const save=async(path,body,message)=>{if(await mutate(path,body,message)){state.setData(body);await state.reload();}};
 return <Result state={state}>{value=>kind==='operator'?<OperatorForm value={value} busy={busy} mutate={save} onDirty={onDirty}/>:<ModerationForm value={value} busy={busy} mutate={save} onDirty={onDirty}/>}</Result>;
}
