import SettlementView from '../../features/settlement/components/SettlementView';
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useFocusEffect, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useAccount } from '../../features/account/hooks/AccountProvider';
import { won, confirm } from '../../shared/utils/workspace';
import { Missing } from '../../features/account/components/Screen';
import { Banner } from '../../shared/components/feedback';
import { Button } from '../../shared/components/ui';
import { colors, layout, spacing } from '../../shared/theme/tokens';
import { useSharedGroupUpdates } from '../../features/group/hooks/useSharedGroupUpdates';
import SharedGroupUpdateNotice from '../../features/group/components/SharedGroupUpdateNotice';
import {useAuth} from '../../features/user/hooks/AuthProvider';
const {spendingMemberId}=require('../../features/spending/utils/spending');
const {settleEvent}=require('../../features/settlement/utils/settlement');
const {settlementSummary}=require('../../features/settlement/utils/settlement-summary');
const {canEditGroup}=require('../../features/group/utils/shared-groups');
export default function SettleScreen(){
 const {id}=useLocalSearchParams();
 const router=useRouter();
 const {session}=useAuth();
 const {db,recordPayment,voidPayment,finalizeSettlement,setToast,loadData,refreshAccount,refreshSharing,accountRefreshError,error:accountError}=useAccount();
 useFocusEffect(React.useCallback(()=>{refreshAccount();refreshSharing();},[refreshAccount,refreshSharing]));
 const [pending,setPending]=useState(null);
 const [paymentError,setPaymentError]=useState(null);
 const [finalizing,setFinalizing]=useState(false);
 const [copying,setCopying]=useState(false);
 const copyingRef=useRef(false);
 const savingPayment=useRef(false);
 usePreventRemove(finalizing,()=>setToast('정산을 확정하고 있어요. 잠시 기다려 주세요.','info'));
 const updates=useSharedGroupUpdates(db.events.find(value=>value.id===id),id);
 const event=updates.event;
 if(!event)return <Missing/>;
 const result=settleEvent(event);
 const canFinalize=canEditGroup(event)&&event.closed&&!event.settlementFinalized&&result.transfers.length===0;
 const name=id=>event.people.find(p=>p.id===id)?.name||'알 수 없음';
 const summary=()=>settlementSummary(event,result.transfers);
 async function savePayment(action) {
   if(savingPayment.current||!event.closed||!canEditGroup(event)||event.settlementFinalized||!updates.canUseCurrent())return;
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
 const finalize=()=>{
   if(savingPayment.current||!canFinalize||!updates.canUseCurrent())return;
   return confirm('정산을 완료할까요?','확정하면 지출·부담액·입금 기록이 잠겨요. 정산을 되돌릴 수 없어요.',async()=>{
     if(savingPayment.current||!canEditGroup(event)||!event.closed||event.settlementFinalized||!updates.canUseCurrent())return;
     savingPayment.current=true;setFinalizing(true);
     try{await finalizeSettlement(event.id);setToast('정산을 확정했어요.');}
     catch(failure){setToast(failure.message||'정산을 확정하지 못했어요.','error');}
     finally{savingPayment.current=false;setFinalizing(false);}
   });
 };
 const copy=async()=>{
   if(copyingRef.current||savingPayment.current||!updates.canUseCurrent())return;
   copyingRef.current=true;setCopying(true);
   try{if(!(await Clipboard.setStringAsync(summary())))throw Error();setToast('정산 내역을 복사했어요.');}
   catch{setToast('정산 내역을 복사하지 못했어요.','error');}
   finally{copyingRef.current=false;setCopying(false);}
 };
 return <><Stack.Screen options={{title:event.settlementFinalized?'정산 완료':event.closed?'정산 내역':'중간 정산',headerRight:()=>
   <Button variant="ghost" accessibilityLabel="정산 내역 복사" busy={copying} disabled={updates.blocked||!!pending||finalizing} onPress={copy}
     style={{minHeight:layout.touch,paddingVertical:spacing.sm}} icon={<Ionicons name="copy-outline" size={layout.icon} color={colors.positive}/>}>복사</Button>
 }}/><SharedGroupUpdateNotice updates={updates}/><View style={{flex:1}} pointerEvents={updates.blocked?'none':'auto'} accessibilityElementsHidden={!!(updates.changed||updates.unavailable)} importantForAccessibility={updates.changed||updates.unavailable?'no-hide-descendants':'auto'}><Banner message={accountRefreshError} onRetry={()=>refreshAccount()}/><SettlementView event={event} result={result}
   currentMemberId={spendingMemberId(event,session?.user.id)}
   onOpenExpense={expenseId=>{if(updates.canUseCurrent())router.push({pathname:'/expense/[id]',params:{groupId:event.id,id:expenseId}});}}
   blocked={updates.blocked}
   pendingPayment={pending} paymentError={accountError ? null : paymentError} onRetryPayment={retryPayment}
   onFinalize={canFinalize?finalize:undefined} finalizing={finalizing}
 onRecord={event.closed?t=>confirm('입금을 확인할까요?',name(t.from)+' → '+name(t.to)+' '+won(t.amount)+'이 실제로 송금된 것으로 기록합니다.',()=>savePayment({transfer:t})):undefined}
 onVoid={event.closed?id=>confirm('확인 기록을 취소할까요?','실제 송금이 없었거나 잘못 확인한 경우에만 취소하세요. 남은 송금이 다시 계산됩니다.',()=>savePayment({paymentId:id})):undefined}
 /></View></>;
}
