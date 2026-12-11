import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect,useRouter } from 'expo-router';
import InvitationInbox from '../../features/group/components/InvitationInbox';
import Home from '../../features/group/components/GroupsList';
import CreateGroupSheet from '../../features/group/components/CreateGroupSheet';
import { Button } from '../../shared/components/ui';
import Sheet from '../../shared/components/ui/Sheet';
import { textStyles } from '../../shared/theme/tokens';
import { useAccount, useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import { Banner } from '../../shared/components/feedback';
import {useAuth} from '../../features/user/hooks/AuthProvider';

export default function GroupsScreen() {
  const {session}=useAuth();
  const { db, ready, pendingSaves, sharingBusy, refreshSharing, refreshNotifications, refreshMemberFriends, refreshAccount, accountRefreshing, accountRefreshError, deleteEmptyGroup, setToast } = useAccount();
  const [selection, setSelection] = useState(null);
  const [creating,setCreating]=useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing,setRefreshing]=useState(false);
  const refreshLock=useRef(false);
  const deleteLock=useRef(false);
  useAccountRefreshBlock(!!selection||creating);
  useFocusEffect(React.useCallback(()=>{refreshSharing();refreshNotifications();refreshAccount();},[refreshSharing,refreshNotifications,refreshAccount]));
  const router = useRouter();

  async function refresh() {
    if(refreshLock.current||!ready||pendingSaves>0||selection||sharingBusy)return;
    refreshLock.current=true;setRefreshing(true);
    try {
      const results=await Promise.all([refreshAccount({manual:true}),refreshSharing(),refreshNotifications(),refreshMemberFriends()]);
      setToast(results.every(Boolean)?'최신 모임 내역을 불러왔어요.':'일부 내역을 새로고침하지 못했어요. 연결과 저장 상태를 확인해 주세요.',results.every(Boolean)?'success':'error');
    }finally{refreshLock.current=false;setRefreshing(false);}
  }

  async function remove() {
    if (deleteLock.current || !selection) return;
    deleteLock.current=true;setBusy(true);
    try {
      await deleteEmptyGroup(selection.id);
      setSelection(null);
      setToast('모임을 삭제했어요.');
    } catch (failure) { setToast(failure.message || '모임을 삭제하지 못했어요.', 'error'); }
    finally { deleteLock.current=false;setBusy(false); }
  }

  return <>
    <Home events={db.events} userId={session?.user.id} onReviewMembers={()=>router.push('/spending')} header={<View><Banner message={accountRefreshError} onRetry={refreshing||accountRefreshing?undefined:refresh}/><InvitationInbox/></View>} onOpen={id => router.push({pathname:'/group/[id]',params:{id}})} onNew={() => setCreating(true)}
      onSettle={id => router.push({pathname:'/settle/[id]',params:{id}})}
      refreshing={refreshing} onRefresh={refresh} refreshEnabled={ready&&pendingSaves===0&&!selection&&!sharingBusy} deleteDisabled={busy||pendingSaves>0||sharingBusy||refreshing}
      onDeleteGroup={setSelection} onPastGroups={()=>router.push({pathname:'/account/groups',params:{filter:'completed'}})}/>
    <CreateGroupSheet visible={creating} onClose={()=>setCreating(false)}/>
    <Sheet visible={!!selection} title="모임을 삭제하시겠습니까?" onClose={() => { if (!busy) setSelection(null); }}>
      <Text style={textStyles.label}>{selection?.name}</Text>
      <Text style={textStyles.body}>지출·입금·정산 이력이 없는 모임을 삭제해요. 삭제하면 복구할 수 없어요.</Text>
      {!!selection?.sharing&&<Text style={textStyles.secondary}>공유 멤버의 목록에서도 사라지고 초대와 공유 링크가 취소돼요.</Text>}
      <Button variant="accent" busy={busy} onPress={remove}>모임 삭제</Button>
      <Button variant="ghost" disabled={busy} onPress={() => setSelection(null)}>취소</Button>
    </Sheet>
  </>;
}
