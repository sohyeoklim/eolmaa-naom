import React,{useState} from 'react';
import {Switch,Text,View} from 'react-native';
import {Button,s} from '../../../shared/components/workspace-ui';

const fields=[
  {key:'invitation',label:'모임 초대'},
  {key:'group_change',label:'모임 변경'},
  {key:'settlement_request',label:'정산 요청·입금 확인'},
  {key:'settlement_complete',label:'정산 완료'},
  {key:'reminder',label:'미정산 알림'},
  {key:'service_notice',label:'서비스 공지'},
] as const;
type Settings=Record<(typeof fields)[number]['key'],boolean>;

export default function NotificationSettingsForm({value,onSave,busy}:{value:Settings;onSave:(value:Settings)=>void;busy:boolean}){
  const [draft,setDraft]=useState(value);
  return <View style={s.card}>
    {fields.map(({key,label})=><View key={key} style={s.row}>
      <Text style={[s.body,{flex:1}]}>{label}</Text>
      <Switch accessibilityLabel={label} value={!!draft[key]} disabled={busy} onValueChange={next=>setDraft(current=>({...current,[key]:next}))}/>
    </View>)}
    <Button secondary={false} danger={false} disabled={busy} busy={busy} onPress={()=>onSave(draft)}>알림 설정 저장</Button>
  </View>;
}
