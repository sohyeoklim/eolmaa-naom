import SettlementView from '../../features/settlement/components/SettlementView';
import React, { useRef, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useAccount } from '../../features/account/hooks/AccountProvider';
import { won, confirm } from '../../shared/utils/workspace';
import { Missing } from '../../features/account/components/Screen';
import { Banner } from '../../shared/components/feedback';
import { useSharedGroupUpdates } from '../../features/group/hooks/useSharedGroupUpdates';
import SharedGroupUpdateNotice from '../../features/group/components/SharedGroupUpdateNotice';
const {settle}=require('../../features/settlement/utils/settlement');
const {settlementSummary}=require('../../features/settlement/utils/settlement-summary');
export default function SettleScreen(){
 const {id}=useLocalSearchParams();
 const {db,recordPayment,voidPayment,setToast,requestInterimSettlement,loadData,refreshAccount,refreshSharing,accountRefreshError,error:accountError}=useAccount();
 useFocusEffect(React.useCallback(()=>{refreshAccount();refreshSharing();},[refreshAccount,refreshSharing]));
 const [requesting,setRequesting]=useState(false);
 const [pending,setPending]=useState(null);
 const [paymentError,setPaymentError]=useState(null);
 const savingPayment=useRef(false);
 const updates=useSharedGroupUpdates(db.events.find(value=>value.id===id),id);
 const event=updates.event;
 if(!event)return <Missing/>;
 const result=settle(event.people,event.expenses,event.payments);
 const canRequest=!event.closed&&!event.readOnly&&!event.interimSettlementRequested&&result.transfers.some(transfer=>event.sharing?.members?.some(member=>member.memberId===transfer.from));
 const name=id=>event.people.find(p=>p.id===id)?.name||'알 수 없음';
 const summary=()=>settlementSummary(event,result.transfers);
 async function savePayment(action) {
   if(savingPayment.current)return;
   savingPayment.current=true;
   setPending(action);
   setPaymentError(null);
   try {
     if(action.transfer) {
       await recordPayment(event.id,action.transfer);
       setToast(`${won(action.transfer.amount)} 입금을 확인했어요.`);
     } else {
       await voidPayment(event.id,action.paymentId);
       setToast('입금 확인을 취소했어요.');
     }
   } catch(failure) {
     setPaymentError({action,conflict:failure.status===409});
     setToast(failure.status===409?'송금 내역이 바뀌었어요. 최신 내역을 확인해 주세요.':'입금 확인 변경을 저장하지 못했어요.','error');
   } finally {
     savingPayment.current=false;
     setPending(null);
   }
 }
 const retryPayment=()=>paymentError.conflict
   ? confirm('최신 내역을 불러올까요?','서버에 저장되지 않은 변경은 반영되지 않아요.',loadData)
   : savePayment(paymentError.action);
 return <><Stack.Screen options={{title:event.closed?'정산 내역':'중간정산'}}/><SharedGroupUpdateNotice updates={updates}/><View style={{flex:1}} pointerEvents={updates.blocked?'none':'auto'} accessibilityElementsHidden={!!(updates.changed||updates.unavailable)} importantForAccessibility={updates.changed||updates.unavailable?'no-hide-descendants':'auto'}><Banner message={accountRefreshError} onRetry={()=>refreshAccount()}/><SettlementView event={event} result={result}
   blocked={updates.blocked}
   pendingPayment={pending} paymentError={accountError ? null : paymentError} onRetryPayment={retryPayment}
 onRequest={canRequest ? ()=>confirm('중간정산을 요청할까요?','지금 보낼 돈이 있는 연결 멤버에게 알림을 보내요.',async()=>{
   if(requesting)return;
   setRequesting(true);
   try{await requestInterimSettlement(event.id);setToast('중간정산을 요청했어요.');}
   catch(error){setToast(error.message||'중간정산을 요청하지 못했어요.','error');}
   finally{setRequesting(false);}
 }) : undefined} requesting={requesting}
 onRecord={t=>confirm('입금을 확인할까요?',name(t.from)+' → '+name(t.to)+' '+won(t.amount)+'이 실제로 송금된 것으로 기록합니다.',()=>savePayment({transfer:t}))}
 onVoid={id=>confirm('확인 기록을 취소할까요?','실제 송금이 없었거나 잘못 확인한 경우에만 취소하세요. 남은 송금이 다시 계산됩니다.',()=>savePayment({paymentId:id}))}
 onShare={async()=>{if(!updates.canUseCurrent())return;try{const result=await Share.share({message:summary()});if(result.action===Share.sharedAction)setToast(Platform.OS==='android'?'공유 메뉴를 열었어요.':'정산 결과를 공유했어요.');}catch{setToast('정산 결과를 공유하지 못했어요.','error');}}}
 onCopy={async()=>{if(!updates.canUseCurrent())return;try{if(!(await Clipboard.setStringAsync(summary())))throw Error();setToast('정산 결과를 복사했어요.');}catch{setToast('정산 결과를 복사하지 못했어요.','error');}}}
 /></View></>;
}
