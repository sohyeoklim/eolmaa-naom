import React from 'react';
import { useFocusEffect,useLocalSearchParams, useRouter } from 'expo-router';
import EventOverview from '../../components/GroupDetail';
import { useAccount } from '../workspace/AccountProvider';
import { Missing } from '../workspace/Screen';
import { confirm, uid } from '../workspace/shared';
const {enableRounds,addRound,deleteRound,changeMember}=require('../../rounds');

export default function GroupScreen() {
  const {id}=useLocalSearchParams();
  const router=useRouter();
  const {db,commitEvent,finishEvent,refreshSharing}=useAccount();
  useFocusEffect(React.useCallback(()=>{refreshSharing();},[refreshSharing]));
  const event=db.events.find(value=>value.id===id);
  if(!event)return <Missing/>;
  const openResult=()=>router.push({pathname:'/settle/[id]',params:{id:event.id}});
  return <>
    <EventOverview key={event.id} event={event}
      onAdd={roundId=>router.push({pathname:'/expense/new',params:{groupId:event.id,...(roundId?{roundId}:{})}})}
      onSaveRound={async options=>{const id=uid();await commitEvent(event.id,false,current=>(current.rounds?.length?addRound:enableRounds)(current,{...options,id,segmentId:uid()},new Date().toISOString()));return id;}}
      onDeleteRound={roundId=>commitEvent(event.id,false,current=>deleteRound(current,roundId))}
      onMemberChange={options=>commitEvent(event.id,false,current=>changeMember(current,{...options,id:uid(),personId:uid()},new Date().toISOString()))}
      onOpenExpense={expense=>router.push(event.closed||event.readOnly ? {pathname:'/expense/[id]',params:{id:expense.id,groupId:event.id}} : {pathname:'/expense/new',params:{groupId:event.id,expenseId:expense.id}})}
      onFinish={()=>confirm(event.type==='여행'?'여행을 끝낼까요?':'모임을 끝낼까요?','일정이 모두 끝났나요? 종료한 모임의 정산 내역은 모임 목록에서 다시 열 수 있어요.',()=>{if(finishEvent(event.id))router.dismissTo('/');})}
      onResult={openResult}/>
  </>;
}
