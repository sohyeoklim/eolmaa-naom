import React,{useState} from 'react';
import {Text,View} from 'react-native';
import Button from '../../../shared/components/ui/Button';
import {CompactCard,CompactLink,EmptyMessage,StatusBadge,compactStyles as s} from '../../../shared/components/ui/CompactList';
const {displayDate}=require('../../../shared/utils/display-date');
const documentNames:Record<string,string>={terms:'서비스 이용약관',privacy:'개인정보 처리방침',optional_profile:'선택 프로필 정보'};

export default function ConsentList({data,busy,onRead,onToggle}:{data:any;busy:boolean;onRead:(doc:any)=>void;onToggle:(doc:any,accepted:boolean)=>void}) {
  const [historyOpen,setHistoryOpen]=useState(false);
  return <>
    {!data.documents.length&&<EmptyMessage icon="document-text-outline" title="시행 중인 약관을 준비하고 있어요."/>}
    {data.documents.map((doc:any)=>{
      const accepted=data.acceptedDocumentIds.includes(doc.id),reconfirm=doc.reconfirm&&!accepted;
      return <CompactCard key={doc.id}>
        <CompactLink title={documentNames[doc.type]||doc.title} icon="document-text-outline" onPress={()=>onRead(doc)} badge={<StatusBadge label={doc.required?'필수':'선택'}/>}/>
        <View style={[s.row,s.between]}>
          <View style={s.copy}><StatusBadge label={accepted?'동의 완료':reconfirm?'재동의 필요':'동의 이력 없음'} tone={accepted?'positive':reconfirm?'warning':'neutral'}/><Text style={s.caption}>버전 {doc.version}</Text></View>
          <Button variant="ghost" style={s.action} busy={busy} accessibilityLabel={`${documentNames[doc.type]||doc.title} ${accepted?'동의 철회':'동의'}`} onPress={()=>onToggle(doc,!accepted)}>{accepted?'동의 철회':'읽고 동의'}</Button>
        </View>
      </CompactCard>;
    })}
    {data.documents.some((doc:any)=>doc.required&&data.acceptedDocumentIds.includes(doc.id))&&<Text style={s.caption}>서비스 이용 동의 철회 후 계정을 삭제하려면 회원 탈퇴 메뉴를 이용해 주세요.</Text>}
    <CompactCard style={{marginTop:12}}>
      <CompactLink title={`동의 이력 ${data.history.length}건`} icon="time-outline" expanded={historyOpen} onPress={()=>setHistoryOpen(!historyOpen)}/>
      {historyOpen&&<View style={s.divider}>
        {!data.history.length&&<Text style={s.caption}>아직 동의 이력이 없어요.</Text>}
        {data.history.map((history:any,index:number)=>{
          const type=history.documentType||history.document_type,withdrawn=history.withdrawnAt||history.withdrawn_at,accepted=history.acceptedAt||history.accepted_at;
          return <View key={index} style={[s.row,{paddingVertical:8}]}><View style={s.copy}><Text style={s.title}>{documentNames[type]||'약관'}</Text><Text style={s.caption}>{history.version} · 동의 {displayDate(accepted,{time:true})}</Text>{withdrawn&&<Text style={s.caption}>철회 {displayDate(withdrawn,{time:true})}</Text>}</View><StatusBadge label={withdrawn?'철회':'동의'} tone={withdrawn?'neutral':'positive'}/></View>;
        })}
      </View>}
    </CompactCard>
  </>;
}
