import React, { useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect,useRouter } from 'expo-router';
import InvitationInbox from '../../components/InvitationInbox';
import Home from '../../components/GroupsList';
import { Button } from '../../components/ui';
import Sheet from '../../components/ui/Sheet';
import { textStyles } from '../../theme/tokens';
import { useAccount } from '../workspace/AccountProvider';

export default function GroupsScreen() {
  const { db, refreshSharing, refreshNotifications, finalizeSettlement, setToast } = useAccount();
  const [selection, setSelection] = useState(null);
  const [busy, setBusy] = useState(false);
  useFocusEffect(React.useCallback(()=>{refreshSharing();refreshNotifications();},[refreshSharing,refreshNotifications]));
  const router = useRouter();

  async function finalize() {
    if (busy || !selection) return;
    setBusy(true);
    try {
      await finalizeSettlement(selection.id);
      setSelection(null);
      setToast('정산을 확정했어요.');
    } catch (failure) { setToast(failure.message || '정산을 확정하지 못했어요.', 'error'); }
    finally { setBusy(false); }
  }

  return <>
    <Home events={db.events} header={<InvitationInbox/>} onOpen={id => router.push({pathname:'/group/[id]',params:{id}})} onNew={() => router.push('/group/new')}
      onFinalize={setSelection}/>
    <Sheet visible={!!selection} title="정산을 완료할까요?" onClose={() => { if (!busy) setSelection(null); }}>
      <Text style={textStyles.label}>{selection?.name}</Text>
      <Text style={textStyles.body}>실제로 송금과 입금 확인이 모두 끝났는지 확인해 주세요.</Text>
      <Text style={textStyles.body}>확정하면 지출, 멤버별 부담액, 송금 기록이 잠겨요. 입금 확인을 취소하거나 정산을 되돌릴 수 없어요.</Text>
      <Text style={textStyles.secondary}>확정 후에도 내역을 조회할 수 있고, 공유 링크로 합류해 같은 내역을 볼 수 있어요.</Text>
      <Button variant="accent" busy={busy} onPress={finalize}>정산 확정</Button>
      <Button variant="ghost" disabled={busy} onPress={() => setSelection(null)}>취소</Button>
    </Sheet>
  </>;
}
