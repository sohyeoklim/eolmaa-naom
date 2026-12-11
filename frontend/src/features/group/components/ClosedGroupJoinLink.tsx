import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useAuth } from '../../user/hooks/AuthProvider';
import { useAccount, useAccountRefreshBlock } from '../../account/hooks/AccountProvider';
import { confirm } from '../../../shared/utils/workspace';
import { ChoiceList, s } from './MemberControls';
import Button from '../../../shared/components/ui/Button';
import Sheet from '../../../shared/components/ui/Sheet';

type Person = { id: string; name: string };

function webBase() {
  const origin = Platform.OS === 'web' ? globalThis.location?.origin : undefined;
  const configured = process.env.EXPO_PUBLIC_WEB_URL?.trim() || origin;
  if (!configured) throw Error('모임 링크를 만들려면 얼마 나옴 웹 주소가 필요해요.');
  const base = new URL(configured);
  const development = base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname);
  if (base.protocol !== 'https:' && !development) throw Error('얼마 나옴 웹 주소는 HTTPS를 사용해야 해요.');
  if (base.username || base.password || base.search || base.hash) throw Error('얼마 나옴 웹 주소를 확인해 주세요.');
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  return base;
}

export default function ClosedGroupJoinLink({ event, embedded = false }: any) {
  const { session } = useAuth();
  const { issueJoinLink, revokeJoinLink, sharingBusy, setToast } = useAccount();
  const [open, setOpen] = useState(false);
  useAccountRefreshBlock(open);
  const [chosenOwner, setChosenOwner] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [link, setLink] = useState('');
  const owner = event.sharing?.memberId || event.people.find((person: Person) => person.id === `self:${session?.user.id}`)?.id;
  const ownerId = owner || chosenOwner;
  const candidates: Person[] = event.people.filter((person: Person) =>
    person.id !== ownerId && !person.id.startsWith('self:') && !person.id.startsWith('member:') &&
    !event.sharing?.members?.some((member: any) => member.memberId === person.id) &&
    !event.sharing?.invitations?.some((invite: any) => invite.memberId === person.id && invite.status === 'pending'));
  const selectedIds = memberIds.filter(id => candidates.some(person => person.id === id));

  async function copy(url: string, issued = false) {
    try {
      if (!await Clipboard.setStringAsync(url)) throw Error();
      setToast(issued ? '합류 링크를 발급하고 복사했어요.' : '링크를 복사했어요.');
    } catch { setToast(issued ? '링크를 발급했어요. 표시된 주소를 직접 복사해 주세요.' : '복사할 수 없어요. 표시된 주소를 직접 복사해 주세요.', 'error'); }
  }

  async function issue() {
    try {
      const base = webBase();
      const result = await issueJoinLink({ eventId: event.id, ownerMemberId: ownerId, memberIds: selectedIds });
      const url = new URL(`join/${result.token}`, base).toString();
      setLink(url);
      await copy(url, true);
    } catch (failure: any) {
      setToast(failure.status === 409 ? '자리가 바뀌었어요. 멤버를 다시 선택해 주세요.' : failure.message || '합류 링크를 발급하지 못했어요.', 'error');
    }
  }

  function revoke() {
    confirm('합류 링크를 끌까요?', '이 링크로 새 멤버가 합류할 수 없게 돼요. 이미 합류한 멤버의 접근은 멤버 관리에서 따로 해제할 수 있어요.', async () => {
      try {
        await revokeJoinLink(event.id);
        setLink('');
        setToast('합류 링크를 껐어요.');
      } catch { setToast('합류 링크를 끄지 못했어요. 다시 시도해 주세요.', 'error'); }
    });
  }

  const content = <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={s.box}>
        {!owner && <>
          <Text style={s.label}>기존 멤버 중 총무인 나를 선택하세요.</Text>
          <ChoiceList data={event.people} value={chosenOwner} onSelect={(id: string) => { setChosenOwner(id); setMemberIds([]); }}/>
        </>}
        {!!ownerId && <>
          <Text style={s.title}>링크로 합류할 멤버</Text>
          <Text style={s.hint}>링크를 받은 사람은 로그인 후 선택한 자리 중 하나로 합류해 내역을 볼 수 있어요. 해당 멤버에게만 링크를 보내세요.</Text>
          {!candidates.length && <Text style={s.hint}>연결할 수 있는 이름 멤버가 없어요.</Text>}
          {candidates.map(person => {
            const checked = memberIds.includes(person.id);
            return <Pressable key={person.id} accessibilityRole="checkbox" accessibilityLabel={`${person.name} 합류 가능한 멤버`} accessibilityState={{ checked }}
              style={[s.chip, checked && s.selected]} onPress={() => setMemberIds(ids => checked ? ids.filter(id => id !== person.id) : [...ids, person.id])}>
              <Text style={s.label}>{checked ? '✓ ' : ''}{person.name}</Text>
            </Pressable>;
          })}
          <Button busy={sharingBusy} disabled={selectedIds.length === 0} onPress={issue}>링크 발급하고 복사</Button>
          <Text style={s.hint}>링크는 7일간 유효해요. 새로 발급하면 이전 링크는 닫혀요.</Text>
        </>}
        {!!link && <><Text selectable style={s.label}>{link}</Text><Button variant="ghost" onPress={() => copy(link)}>다시 복사</Button></>}
        <Button variant="ghost" disabled={sharingBusy} onPress={revoke}>합류 링크 끄기</Button>
      </ScrollView>;
  if (embedded) return content;
  return <View style={s.box}>
    <Button variant="ghost" onPress={() => setOpen(true)}>모임 합류 링크</Button>
    <Sheet visible={open} title="모임 합류 링크" onClose={() => setOpen(false)}>{content}</Sheet>
  </View>;
}
