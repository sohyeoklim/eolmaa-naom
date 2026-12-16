import React from 'react';
import {Text,View} from 'react-native';
import Sheet from '../../shared/components/ui/Sheet';
import Button from '../../shared/components/ui/Button';
import {Loading} from '../../shared/components/feedback';
import {textStyles} from '../../shared/theme/tokens';
import { Stack,useFocusEffect,useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import EventOverview from '../../features/group/components/GroupDetail';
import GroupMembers from '../../features/group/components/GroupMembers';
import { useAccount, useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import { Missing } from '../../features/account/components/Screen';
import { confirm, uid, won } from '../../shared/utils/workspace';
import { useSharedGroupUpdates } from '../../features/group/hooks/useSharedGroupUpdates';
import SharedGroupUpdateNotice from '../../features/group/components/SharedGroupUpdateNotice';
const {changeMember}=require('../../features/group/utils/rounds');

export default function GroupScreen() {
  const {id}=useLocalSearchParams();
  const router=useRouter();
  const {db,commitEvent,finishEvent,deleteExpense,deleteEmptyGroup,finalizeSettlement,refreshSharing,refreshAccount,accountRefreshError,setToast}=useAccount();
  const [finishing,setFinishing]=React.useState(false);
  const [finished,setFinished]=React.useState(false);
  const [settlementStarted,setSettlementStarted]=React.useState(false);
  const [finishError,setFinishError]=React.useState('');
  const [selection,setSelection]=React.useState(null),[deleting,setDeleting]=React.useState(false),[finalizing,setFinalizing]=React.useState(false);
  useAccountRefreshBlock(!!selection);
  const finishLock=React.useRef(false);
  useFocusEffect(React.useCallback(()=>{refreshSharing();refreshAccount();},[refreshSharing,refreshAccount]));
  usePreventRemove(finishing||deleting||finalizing,()=>setToast('변경 내용을 저장하고 있어요. 잠시 기다려 주세요.','info'));
  React.useEffect(()=>{if(finished)router.dismissTo('/groups');},[finished,router]);
  React.useEffect(()=>{if(settlementStarted)router.replace({pathname:'/settle/[id]',params:{id}});},[settlementStarted,router,id]);
  const updates=useSharedGroupUpdates(db.events.find(value=>value.id===id),id);
  const event=updates.event;
  if(!event)return deleting||finished?<Loading label="모임 목록으로 돌아가고 있어요…"/>:<Missing/>;
  const openResult=()=>{if(updates.canUseCurrent())router.push({pathname:'/settle/[id]',params:{id:event.id}});};
  const finish=()=>{
    if(finishLock.current||event.closed||!updates.canUseCurrent())return;
    confirm('정산을 시작할까요?','빠진 지출이 없는지 확인해 주세요. 정산을 시작하면 지출과 멤버를 추가하거나 수정할 수 없어요. 정산 내역에서 실제 송금 후 입금을 확인할 수 있어요.',async()=>{
      if(finishLock.current||event.closed||!updates.canUseCurrent())return;
      finishLock.current=true;setFinishing(true);setFinishError('');
      try {
        await finishEvent(event.id);
        setFinishing(false);
        setSettlementStarted(true);
      }catch(failure){
        const message=failure.message||'정산을 시작하지 못했어요. 연결을 확인하고 다시 시도해 주세요.';
        setFinishError(message);setToast(message,'error');
      }finally{finishLock.current=false;setFinishing(false);}
    });
  };
  const remove=async()=>{
    if(finishLock.current||!selection)return;
    finishLock.current=true;setDeleting(true);
    try{
      if(selection.kind==='expense')await deleteExpense(event.id,selection.expense.id);
      else{await deleteEmptyGroup(event.id);setFinished(true);}
      setSelection(null);setToast(selection.kind==='expense'?'지출을 삭제했어요.':'모임을 삭제했어요.');
    }catch(failure){setToast(failure.message||'삭제하지 못했어요. 다시 시도해 주세요.','error');}
    finally{finishLock.current=false;setDeleting(false);}
  };
  const finalize=()=>{
    if(finishLock.current)return;
    confirm('정산을 완료할까요?','확정하면 지출·부담액·입금 기록이 잠겨요. 정산을 되돌릴 수 없어요.',async()=>{
      if(finishLock.current)return;
      finishLock.current=true;setFinalizing(true);
      try{await finalizeSettlement(event.id);setToast('정산을 확정했어요.');}
      catch(failure){setToast(failure.message||'정산을 확정하지 못했어요.','error');}
      finally{finishLock.current=false;setFinalizing(false);}
    });
  };
  return <>
    <Stack.Screen options={{headerRight:()=> <GroupMembers key={event.id} event={event} disabled={updates.blocked||finishing||deleting||finalizing} finishing={finishing} onFinish={finish}
      onReport={()=>{if(updates.canUseCurrent())router.push({pathname:'/account/[section]',params:{section:'report',groupId:event.sharing.id}});}}
      onChange={options=>commitEvent(event.id,false,current=>changeMember(current,{...options,id:uid(),personId:uid()},new Date().toISOString()))}/>}}/>
    <SharedGroupUpdateNotice updates={updates}/>
    <View style={{flex:1}} pointerEvents={updates.blocked?'none':'auto'} accessibilityElementsHidden={!!(updates.changed||updates.unavailable)} importantForAccessibility={updates.changed||updates.unavailable?'no-hide-descendants':'auto'}>
    <EventOverview key={event.id} event={event} finishing={finishing} mutating={finishing||deleting||finalizing} finishError={finishError} refreshError={accountRefreshError} onRefresh={()=>refreshAccount()}
      onDeleteExpense={expense=>{if(!finishLock.current)setSelection({kind:'expense',expense});}}
      onDeleteGroup={()=>{if(!finishLock.current)setSelection({kind:'group'});}} onFinalize={finalize}
      onAdd={()=>router.push({pathname:'/expense/new',params:{groupId:event.id}})}
      onOpenExpense={expense=>{if(updates.canUseCurrent())router.push(event.closed||event.readOnly ? {pathname:'/expense/[id]',params:{id:expense.id,groupId:event.id}} : {pathname:'/expense/new',params:{groupId:event.id,expenseId:expense.id}});}}
      onFinish={finish}
      onResult={openResult}/>
    </View>
    <Sheet visible={!!selection} title="삭제하시겠습니까?" onClose={()=>{if(!deleting)setSelection(null);}}>
      <Text style={textStyles.label}>{selection?.kind==='expense'?`${selection.expense.name} · ${won(selection.expense.amount)}`:event.name}</Text>
      <Text style={textStyles.body}>{selection?.kind==='expense'?'이 지출을 삭제하고 정산 금액을 다시 계산해요. 기존 입금 기록은 유지해요.':'지출·입금·정산 이력이 없는 모임을 삭제해요. 공유 멤버의 목록에서도 사라지고 초대·공유 링크가 취소돼요.'}</Text>
      <Text style={textStyles.secondary}>삭제하면 복구할 수 없어요.</Text>
      <Button variant="accent" busy={deleting} onPress={remove}>{selection?.kind==='expense'?'지출 삭제':'모임 삭제'}</Button>
      <Button variant="ghost" disabled={deleting} onPress={()=>setSelection(null)}>취소</Button>
    </Sheet>
  </>;
}
