import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AuthScreen from '../../features/user/components/AuthScreen';
import { useAuth } from '../../features/user/hooks/AuthProvider';
import { Banner, Loading } from '../../shared/components/feedback';
import Button from '../../shared/components/ui/Button';
import Sheet from '../../shared/components/ui/Sheet';
import { s as choices } from '../../features/group/components/MemberControls';
import { useAccount } from '../../features/account/hooks/AccountProvider';
import { s } from '../../shared/components/workspace-ui';

export default function JoinClosedGroup() {
  const { token } = useLocalSearchParams();
  return <JoinFlow key={typeof token === 'string' ? token : 'invalid'} token={token}/>;
}

function JoinFlow({ token }) {
  const { session, requestAccount } = useAuth();
  const { claimJoinLink, refreshSharing, setToast } = useAccount();
  const router = useRouter();
  const [preview, setPreview] = useState(null);
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [joinedEvent, setJoinedEvent] = useState('');
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  const [seatChanged, setSeatChanged] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [confirmation, setConfirmation] = useState(null);
  const joining = useRef(false);
  const validToken = typeof token === 'string' && /^[\w-]{43}$/.test(token);
  const fail = React.useCallback(message => { setError(message); setToast(message, 'error'); }, [setToast]);

  useEffect(() => {
    setConfirmation(null);
    if (!validToken) { setToast('올바른 모임 링크를 열어 주세요.', 'error'); return; }
    if (!session) return;
    let current = true;
    setLoading(true);
    setPreview(null);
    setSelected('');
    setJoinedEvent('');
    setError('');
    requestAccount('/api/shared-groups/join-links/preview', { token }, session.token)
      .then(result => { if (current) { setPreview(result); setExpired(false); } })
      .catch(failure => { if (current) {
        setExpired(failure.status === 404);
        fail(failure.status === 404 ? '이 링크가 만료되었거나 닫혔어요. 총무에게 새 링크를 요청해 주세요.' : '모임 정보를 불러오지 못했어요.');
      } })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [token, validToken, session?.token, attempt, fail, setToast]);

  async function openEvent(eventId) {
    setError('');
    setOpening(true);
    try {
      if (eventId.startsWith('shared:') && !await refreshSharing()) {
        setJoinedEvent(eventId);
        fail('모임을 불러오지 못했어요. 다시 시도해 주세요.');
        return;
      }
      router.replace({ pathname: '/group/[id]', params: { id: eventId } });
    } finally { setOpening(false); }
  }

  function confirmSelection() {
    if (joining.current || busy || opening || loading || expired) return;
    const member = preview?.members?.find(value => value.id === selected);
    if (!member || !session) return;
    setError('');
    setConfirmation({ memberId: member.id, name: member.name, groupName: preview.name, sessionToken: session.token });
  }

  async function join() {
    if (joining.current) return;
    if (!confirmation || confirmation.sessionToken !== session?.token || confirmation.memberId !== selected || expired ||
        !preview?.members?.some(value => value.id === confirmation.memberId)) {
      setConfirmation(null);
      return;
    }
    joining.current = true;
    setBusy(true);
    setError('');
    setSeatChanged(false);
    try {
      const eventId = await claimJoinLink(token, confirmation.memberId);
      setJoinedEvent(eventId);
      setConfirmation(null);
      setToast(`‘${confirmation.groupName}’에 합류했어요.`);
      await openEvent(eventId);
    } catch (failure) {
      if (failure.status === 404) {
        setConfirmation(null);
        setExpired(true);
        setPreview(null);
        fail('이 링크가 만료되었거나 닫혔어요. 총무에게 새 링크를 요청해 주세요.');
      } else if (failure.status === 409) {
        setConfirmation(null);
        setToast('선택 가능한 멤버가 바뀌었어요. 내 이름을 다시 선택해 주세요.', 'error');
        setSeatChanged(true);
        setAttempt(value => value + 1);
      } else fail('모임에 합류하지 못했어요. 연결 상태를 확인해 주세요.');
    } finally { joining.current = false; setBusy(false); }
  }

  const eventId = joinedEvent || preview?.eventId;
  return <SafeAreaView style={s.safe} edges={['bottom', 'left', 'right']}>
    <KeyboardAvoidingView style={s.shell} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
        {!validToken ? <Text accessibilityRole="alert" style={s.body}>올바른 모임 링크를 열어 주세요.</Text>
          : !session ? <><Text style={s.title}>지난 모임에 합류하기</Text><Text style={s.sub}>로그인하거나 가입하면 모임에서 내 이름을 선택할 수 있어요.</Text><AuthScreen/></>
          : loading ? <Loading label="지난 모임을 불러오고 있어요…"/>
          : <View style={choices.card}>
            <Banner message={error} onRetry={!error||expired||busy?undefined:eventId?()=>openEvent(eventId):preview?confirmSelection:()=>setAttempt(value=>value+1)}/>
            {eventId ? (!error&&<Button busy={opening} onPress={() => openEvent(eventId)}>모임 열기</Button>)
              : preview?.pendingInvite ? <><Text style={s.body}>이 모임의 초대가 와 있어요. 모임 탭에서 수락해 주세요.</Text><Button onPress={() => router.replace('/groups')}>모임 목록으로</Button></>
              : preview ? <>
                <Text accessibilityRole="header" style={s.title}>{preview.name}</Text>
                {preview.members.length ? <>
                  {seatChanged&&<Banner message="선택 가능한 멤버가 바뀌었어요. 내 이름을 다시 선택해 주세요."/>}
                  <Text style={s.body}>기존 멤버 중 내 이름을 선택하세요.</Text>
                  {preview.members.map(member => <Pressable key={member.id} accessibilityRole="radio"
                    accessibilityState={{ checked: selected === member.id, disabled: busy }} disabled={busy}
                    onPress={() => { setSelected(member.id); setSeatChanged(false); setError(''); }} style={[choices.chip, selected === member.id && choices.selected]}>
                    <Text style={s.body}>{member.name}</Text>
                  </Pressable>)}
                  <Button disabled={!selected} busy={busy} onPress={confirmSelection}>내 이름으로 합류하기</Button>
                </> : <Text style={s.body}>선택할 수 있는 자리가 없어요. 총무에게 확인해 주세요.</Text>}
              </> : expired ? <Button variant="ghost" onPress={() => router.replace('/groups')}>모임 목록으로</Button> : null}
          </View>}
      </ScrollView>
    </KeyboardAvoidingView>
    <Sheet visible={!!confirmation} title="선택한 이름이 본인인가요?" onClose={() => { if (!joining.current) setConfirmation(null); }}>
      <Text style={s.section}>‘{confirmation?.groupName}’의 ‘{confirmation?.name}’님으로 합류합니다.</Text>
      <Text style={s.body}>선택한 멤버의 지출·부담액을 내 소비내역으로 볼 수 있어요. 모임의 지출·정산 내역은 조회만 가능해요.</Text>
      <Text style={s.muted}>다른 사람의 이름이면 다시 선택해 주세요. 잘못 연결하면 총무에게 연결 해제를 요청해야 해요.</Text>
      <Banner message={error}/>
      <Button busy={busy} onPress={join}>네, 이 이름이 맞아요</Button>
      <Button variant="ghost" disabled={busy} onPress={() => setConfirmation(null)}>이름 다시 선택</Button>
    </Sheet>
  </SafeAreaView>;
}
