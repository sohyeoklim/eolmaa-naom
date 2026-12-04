import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAccount } from '../../account/hooks/AccountProvider';
import { Field } from '../../../shared/components/workspace-ui';
import { Button } from '../../../shared/components/ui';
import { Loading } from '../../../shared/components/feedback';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';

type FriendRequest = { id: string; userId: string; name: string };

export default function MemberFriendRequests() {
  const { memberFriends, friendBusy, friendError, refreshMemberFriends, memberFriendAction, setToast } = useAccount();
  const [code, setCode] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  async function reload() {
    setRefreshing(true);
    try {
      if (await refreshMemberFriends()) setToast('회원 친구와 요청을 새로고침했어요.');
      else setToast('회원 친구를 불러오지 못했어요.', 'error');
    } finally { setRefreshing(false); }
  }

  async function sendRequest() {
    const memberCode = code.trim().toLowerCase();
    try {
      const next = await memberFriendAction('/requests', { memberCode });
      if (!next) return;
      setCode('');
      const connected = next.friends.some((friend: FriendRequest) => friend.userId === memberCode);
      const incoming = next.incoming.some((friend: FriendRequest) => friend.userId === memberCode);
      if (connected) setToast('이미 연결된 친구예요.', 'info');
      else if (incoming) setToast('이 친구가 보낸 요청을 수락할 수 있어요.', 'info');
      else setToast('친구 요청을 보냈어요.');
    } catch (error: any) {
      setToast(error.status === 400 ? '상대방의 회원 코드를 확인해 주세요.' : '친구 요청을 보내지 못했어요. 다시 시도해 주세요.', 'error');
    }
  }

  async function respond(request: FriendRequest, action: 'accept' | 'decline' | 'remove') {
    try {
      const next = await memberFriendAction(`/requests/${encodeURIComponent(request.id)}/${action}`, {});
      if (!next) return;
      setToast(action === 'accept' ? `${request.name}님과 연결됐어요.` : action === 'decline' ? '요청을 거절했어요.' : '보낸 요청을 취소했어요.');
    } catch {
      setToast('요청을 처리하지 못했어요. 새로고침 후 다시 시도해 주세요.', 'error');
    }
  }

  return <View style={s.card}>
    <Text accessibilityRole="header" style={textStyles.label}>회원 친구 추가</Text>
    <Text style={textStyles.secondary}>상대방의 계정 탭에 있는 회원 코드를 입력하세요.</Text>
    <Field label="상대방 회원 코드" value={code} onChangeText={setCode} placeholder="회원 코드 붙여넣기"/>
    <Button onPress={sendRequest} disabled={!code.trim() || friendBusy || refreshing}>친구 요청 보내기</Button>
    <Button variant="ghost" onPress={reload} disabled={friendBusy} busy={refreshing}>친구 요청 새로고침</Button>
    {friendBusy&&<Loading variant="line" label="친구 요청을 처리하고 있어요"/>}
    {!!friendError && <Text accessibilityRole="alert" style={s.error}>{friendError}</Text>}
    {!!memberFriends.incoming.length && <Text accessibilityRole="header" style={textStyles.label}>받은 친구 요청</Text>}
    {memberFriends.incoming.map((request: FriendRequest) => <View key={request.id} style={s.row}>
      <Text style={s.name}>{request.name}</Text>
      <Button variant="ghost" disabled={friendBusy} accessibilityLabel={`${request.name}님의 친구 요청 수락`} onPress={() => respond(request, 'accept')}>수락</Button>
      <Button variant="ghost" disabled={friendBusy} accessibilityLabel={`${request.name}님의 친구 요청 거절`} onPress={() => respond(request, 'decline')}>거절</Button>
    </View>)}
    {!!memberFriends.outgoing.length && <Text accessibilityRole="header" style={textStyles.label}>보낸 친구 요청</Text>}
    {memberFriends.outgoing.map((request: FriendRequest) => <View key={request.id} style={s.row}>
      <Text style={s.name}>{request.name} · 수락 대기</Text>
      <Button variant="ghost" disabled={friendBusy} accessibilityLabel={`${request.name}님에게 보낸 친구 요청 취소`} onPress={() => respond(request, 'remove')}>취소</Button>
    </View>)}
  </View>;
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, padding: spacing.lg, gap: spacing.md, borderWidth: layout.border, borderColor: colors.border, borderRadius: radius.card, marginBottom: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  name: { ...textStyles.label, flex: 1, minWidth: 0 },
  error: { ...textStyles.secondary, color: colors.error },
});
