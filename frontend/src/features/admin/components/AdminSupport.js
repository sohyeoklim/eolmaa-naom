import React,{useRef,useState} from 'react';
import {Image,Text,View} from 'react-native';
import {Button,s} from '../../../shared/components/workspace-ui';
import {Body,Row} from '../../../shared/components/service-ui';
import {confirm} from '../../../shared/utils/workspace';
import {LongField} from './AdminFields';
const {statusLabels}=require('../utils/admin-forms');
const reasons={harassment:'괴롭힘',privacy:'개인정보 노출',spam:'스팸',inappropriate:'부적절한 내용',fraud:'사기 의심',other:'기타'};
export default function AdminSupport({kind,rows,busy,requestAccount,mutate,guard,onDirty}){
 const [selected,setSelected]=useState(null),[text,setText]=useState(''),[status,setStatus]=useState('processing'),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const ticket=kind==='tickets',deletion=kind==='deletions';
 const reading=useRef(false);
 const open=row=>guard(async()=>{
  setError('');
  if(ticket){if(reading.current)return;reading.current=true;setLoading(true);try{const result=await requestAccount(`/api/service/admin/tickets/${row.id}`);setSelected(result);setText('');setStatus(result.status);}catch(failure){setError(failure.message||'문의 내용을 불러오지 못했어요. 다시 선택해 주세요.');}finally{reading.current=false;setLoading(false);}}
  else{setSelected(row);setText(deletion?row.resultMessage||'':row.resolution||'');setStatus(row.status);}
 });
 const editText=value=>{setText(value);setError('');onDirty();};
 const save=()=>{
  if(ticket&&status==='answered'&&!text.trim()&&!selected.replies?.length)return setError('답변 완료로 처리하려면 답변을 입력해 주세요.');
  if(!ticket&&!text.trim())return setError(deletion?'처리 안내를 입력해 주세요.':'신고 처리 내용을 입력해 주세요.');
  const body={body:text,status:deletion?'processing':status};
  mutate(`/api/service/admin/${kind}/${selected.id}`,body,'처리 내용을 저장했어요.',()=>{
   if(ticket){setSelected(current=>({...current,status,replies:[...(current.replies||[]),...(text.trim()?[{body:text}]:[])]}));setText('');}
   else setSelected(current=>({...current,status:body.status,...(deletion?{resultMessage:text}:{resolution:text})}));
  });
 };
 return <><View style={s.card}>{!rows.length&&<Body>해당하는 접수 내역이 없어요.</Body>}{rows.map(row=><Row key={row.id} title={ticket?row.title:deletion?'계정 삭제 내역':reasons[row.reason]||row.reason} detail={statusLabels[row.status]||row.status} onPress={()=>{if(!loading)return open(row);}}/>)}</View>
  {!!error&&<Text accessibilityRole="alert" style={s.warning}>{error}</Text>}{loading&&<Body>상세 내용을 불러오고 있어요…</Body>}
  {selected&&!loading&&<View style={s.card}><Text style={s.section}>{ticket?selected.title:deletion?'계정 삭제 내역':'신고 상세'}</Text>
   {ticket?<><Body>{selected.body}</Body>{selected.contact&&<Body>답변 연락처: {selected.contact}</Body>}{selected.images?.map((uri,index)=><Image key={index} accessibilityLabel={`문의 첨부 ${index+1}`} source={{uri}} style={{height:200,resizeMode:'contain'}}/>)}{selected.replies?.map((reply,index)=><Body key={index}>운영자 답변: {reply.body}</Body>)}</>:deletion?<Body>{selected.resultMessage}</Body>:<><Body>신고 내용: {selected.detail}</Body>{selected.contextJson&&<Body>신고 당시 기록: {selected.contextJson}</Body>}<Body>표시 제한은 신고된 이름·메모를 가립니다. 지출 금액·부담액·입금 기록은 유지합니다.</Body><Button danger disabled={busy} onPress={()=>confirm('신고 내용의 표시를 제한할까요?','신고 대상의 이름·메모만 가립니다. 이 작업은 기존 정산 금액을 바꾸지 않습니다.',()=>mutate(`/api/service/admin/reports/${selected.id}/redact`,{},'신고 내용의 표시를 제한했어요.',undefined,true))}>해당 내용 표시 제한</Button></>}
   {deletion&&selected.status==='completed'?<Body>계정 삭제가 완료된 기록은 수정할 수 없어요.</Body>:<><LongField title={ticket?'운영자 답변':deletion?'처리 안내':'처리 결과 (신고자에게 표시)'} value={text} onChange={editText} disabled={busy}/>
    {!deletion&&<View style={s.chips}>{(ticket?['received','processing','answered']:['received','processing','resolved']).map(value=><Button key={value} secondary disabled={busy} onPress={()=>{setStatus(value);onDirty();}}>{status===value?'✓ ':''}{statusLabels[value]}</Button>)}</View>}
    <Button busy={busy} onPress={save}>{deletion?'처리 안내 저장':'답변·처리 상태 저장'}</Button></>}
  </View>}
 </>;
}
