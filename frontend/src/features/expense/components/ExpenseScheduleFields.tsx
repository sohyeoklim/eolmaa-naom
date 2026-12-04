import React, {useState} from 'react';
import {Text,View} from 'react-native';
import {ChoiceList,s} from '../../group/components/RoundControls';
import Sheet from '../../../shared/components/ui/Sheet';
import Button from '../../../shared/components/ui/Button';
const {getRound}=require('../../group/utils/rounds');
export default function ExpenseScheduleFields({event,draft,onSelect,mode='round'}:any){
  const [pending,setPending]=useState<any>(null);
  if(!event.rounds?.length)return null;
  const round=getRound(event,draft.roundId);
  const attendance=mode==='attendance';
  if(attendance&&(!round||round.segments.length<2))return null;
  const select=(roundId:string,segmentId:string)=>{if(roundId===draft.roundId&&segmentId===draft.attendanceSegmentId)return;if(draft.amount||draft.items.some((item:any)=>item.name||item.mode==='direct'))setPending({roundId,segmentId});else onSelect(roundId,segmentId);};
  return <View style={s.card}><Text style={s.title}>{attendance?'기본 멤버를 가져올 시점':'어느 차수의 지출인가요?'}</Text>
    {attendance?<><ChoiceList data={(round?.segments||[]).filter((item:any)=>item.memberIds.length).map((item:any)=>({id:item.id,name:item.label}))} value={draft.attendanceSegmentId} onSelect={(id:string)=>select(round.id,id)}/><Text style={s.hint}>필요할 때만 선택하세요. 시점을 바꾸면 해당 멤버로 균등 분배를 다시 설정해요.</Text></>:<ChoiceList data={event.rounds} value={draft.roundId} onSelect={(id:string)=>select(id,getRound(event,id).segments.at(-1).id)}/>}
    <Sheet visible={!!pending} title="기본 분배 멤버를 바꿀까요?" onClose={()=>setPending(null)}><Text style={s.hint}>지출 이름·총액·결제자는 유지하고, 입력한 항목과 멤버별 금액을 선택한 시점의 균등 분배로 초기화해요.</Text><Button onPress={()=>{onSelect(pending.roundId,pending.segmentId);setPending(null);}}>분배 초기화하고 변경</Button><Button variant="ghost" onPress={()=>setPending(null)}>취소</Button></Sheet></View>;
}
