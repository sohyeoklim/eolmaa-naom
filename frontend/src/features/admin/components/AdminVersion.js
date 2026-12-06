import React,{useState} from 'react';
import {View} from 'react-native';
import {Button,s} from '../../../shared/components/workspace-ui';
import {Field} from './AdminFields';
import {Body} from '../../../shared/components/service-ui';
import {confirm} from '../../../shared/utils/workspace';
export default function AdminVersion({versions,busy,mutate,guard,onDirty}){
 function load(platform){const value=versions.find(row=>row.platform===platform);return {latest:value?.latestVersion||'1.0.0',minimum:value?.minimumVersion||'0.0.0',storeUrl:value?.storeUrl||'',message:value?.message||''};}
 const [platform,setPlatform]=useState('android'),[draft,setDraft]=useState(()=>load('android'));
 return <View style={s.card}><View style={s.chips}>{['android','ios'].map(value=><Button key={value} secondary disabled={busy} onPress={()=>{if(value!==platform)guard(()=>{setPlatform(value);setDraft(load(value));});}}>{platform===value?'✓ ':''}{value==='ios'?'iOS':'Android'}</Button>)}</View>
  <Body>최소 지원 버전을 올리면 이전 앱에서 업데이트 안내가 표시됩니다. 실제 스토어 주소를 확인해 주세요. 0.0.0은 최소 버전 제한을 적용하지 않는 값입니다.</Body>
  {[['latest','최신 버전'],['minimum','최소 지원 버전'],['storeUrl','실제 스토어 주소'],['message','업데이트 안내']].map(([key,label])=><Field disabled={busy} key={key} label={label} value={draft[key]} onChangeText={value=>{setDraft(current=>({...current,[key]:value}));onDirty();}}/>)}
  <Button busy={busy} onPress={()=>confirm('버전 정책을 저장할까요?',`${platform==='ios'?'iOS':'Android'} 최신 ${draft.latest}, 최소 지원 ${draft.minimum}으로 설정합니다.`,()=>mutate(`/api/service/admin/version/${platform}`,draft,'버전 정책을 저장했어요.'))}>버전 정책 저장</Button>
 </View>;
}
