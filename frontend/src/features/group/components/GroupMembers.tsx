import React, { useRef, useState } from 'react';
import {useRouter} from 'expo-router';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '../../user/hooks/AuthProvider';
import Sheet from '../../../shared/components/ui/Sheet';
import Button from '../../../shared/components/ui/Button';
import {s} from './RoundControls';
import {useAccount,useAccountRefreshBlock} from '../../account/hooks/AccountProvider';
import ClosedGroupJoinLink from './ClosedGroupJoinLink';
import { colors, radius, spacing, textStyles } from '../../../shared/theme/tokens';
const {canEditGroup}=require('../utils/shared-groups');
const {getRound,expenseMemberIds}=require('../utils/rounds');

export default function GroupMembers({event,onChange}:any) {
  const router=useRouter();
  const {session}=useAuth();
  const {revokeInvitation,removeSharedMember,sharingBusy,sharingRefreshing,refreshSharing,setToast}=useAccount();
  const [open,setOpen]=useState(false);
  useAccountRefreshBlock(open);
  const [adding,setAdding]=useState(false);
  const [name,setName]=useState('');
  const [remove,setRemove]=useState<any>(null);
  const [saving,setSaving]=useState(false);
  const saveLock=useRef(false);
  const info=event.sharing,manager=canEditGroup(event),canAdd=manager&&!event.closed;
  const selfId=session?.user.id ? `self:${session.user.id}` : undefined;
  const ownerId=manager ? (info?.memberId ?? selfId) : info?.ownerMemberId;
  const addingMember=canAdd&&adding;
  const round=getRound(event),defaults=expenseMemberIds(event);
  const personName=(id:string)=>event.people.find((person:any)=>person.id===id)?.name||'멤버';
  async function act(action:()=>Promise<any>,success:string) {
    try { await action();setToast(success);return true; }
    catch(e:any) { setToast(e.message||'멤버 변경을 저장하지 못했어요.','error');return false; }
  }

  async function reload() {
    if(await refreshSharing())setToast('모임 내역을 새로고침했어요.');
    else setToast('모임 내역을 불러오지 못했어요.','error');
  }

  async function add(options: { name: string } | { memberId: string }) {
    if(saveLock.current)return;
    saveLock.current=true;
    setSaving(true);
    try {
      const success=await act(async()=>{
        if(!canAdd)throw Error('멤버를 추가할 수 없어요. 모임 상태를 확인해 주세요.');
        await onChange({...options,type:'join'});
      },'memberId' in options?'현재 차수에 멤버를 추가했어요.':'모임에 멤버를 추가했어요.');
      if(success){setName('');setAdding(false);}
    } finally { saveLock.current=false;setSaving(false); }
  }

  function close() {
    if (saving || sharingBusy) return;
    if (remove) {
      setRemove(null);
    } else if (addingMember) {
      setAdding(false);
      setName('');
    } else {
      setAdding(false);
      setName('');
      setOpen(false);
    }
  }

  return <View style={s.card}>
    <View style={s.row}><Text style={s.title}>멤버 · {event.people.length}명</Text><Button variant="ghost" onPress={()=>setOpen(true)}>{manager?'멤버 관리':'멤버 보기'}</Button></View>
    <Text style={s.hint}>{event.people.map((person:any)=>person.name).join(' · ')}</Text>
    {info?.id&&<Button variant="ghost" onPress={()=>router.push({pathname:'/account/[section]',params:{section:'report',groupId:info.id}})}>모임 내용 신고</Button>}
    {manager && event.closed && <ClosedGroupJoinLink event={event}/>}
    {!manager&&<><Text style={s.hint}>총무 {info?.ownerName}님이 기록하는 공유 모임이에요. 멤버는 조회만 할 수 있어요.</Text><Button variant="ghost" busy={sharingRefreshing} onPress={reload}>최신 내역 새로고침</Button></>}
    <Sheet visible={open} title={remove?'회원 연결을 해제할까요?':addingMember?'멤버 추가':manager?'멤버 관리':'멤버 보기'} onClose={close}>
      {remove?<View style={s.box}>
        <Text style={s.hint}>{personName(remove.memberId)}님의 조회 권한을 해제해요. 이름과 기존 지출·부담액은 그대로 유지돼요.</Text>
        <Button busy={sharingBusy} onPress={async()=>{if(await act(()=>removeSharedMember(info.id,remove.userId),'회원 연결을 해제했어요.'))setRemove(null);}}>연결 해제</Button>
        <Button variant="ghost" disabled={sharingBusy} onPress={()=>setRemove(null)}>취소</Button>
      </View>:addingMember?<View style={s.box}>
        <Text style={s.label}>이름</Text>
        <TextInput accessibilityLabel="새 멤버 이름" autoFocus style={s.input} value={name} onChangeText={setName} editable={!saving}
          placeholder="추가할 멤버 이름" returnKeyType="done" onSubmitEditing={()=>{if(name.trim()&&!sharingBusy)add({name});}}/>
        {round&&<Text style={s.hint}>새 멤버는 현재 차수의 기본 멤버에도 포함돼요.</Text>}
        <Button busy={saving} disabled={sharingBusy||!name.trim()} onPress={()=>add({name})}>추가</Button>
        <Button variant="ghost" disabled={saving} onPress={close}>취소</Button>
      </View>:<>
        {canAdd&&<Button variant="ghost" disabled={saving||sharingBusy} onPress={()=>setAdding(true)}>멤버 추가</Button>}
        <FlatList data={event.people} keyExtractor={(person:any)=>person.id} keyboardShouldPersistTaps="handled"
          ListHeaderComponent={<View style={s.box}><Text style={s.hint}>부담하지 않는 사람은 지출의 ‘함께 나눌 멤버’에서 제외하세요. 과거 지출은 바뀌지 않아요.</Text>{round&&<Text style={s.hint}>현재 차수 · {round.name} · 기본 {defaults.length}명</Text>}</View>}
          renderItem={({item}) => {
            const linked = info?.members?.find((member: any) => member.memberId === item.id);
            const pending = info?.invitations?.find((invitation: any) => invitation.memberId === item.id && invitation.status === 'pending');
            const isOwner = ownerId === item.id;
            const isViewer = !manager && info?.memberId === item.id;
            const isConnected = isOwner || linked || isViewer || info?.connectedMemberIds?.includes(item.id);
            const canAddToRound = canAdd && !!round && !defaults.includes(item.id);
            const canDisconnect = manager && !isOwner && Boolean(linked);
            const canCancelInvite = manager && Boolean(pending);
            return <View style={s.card}>
              <View style={styles.memberHeading}>
                <Text style={s.label}>{item.name}{isViewer ? ' (나)' : ''}</Text>
                {isOwner && <Text style={styles.ownerBadge}>총무</Text>}
                {Boolean(isConnected) && <Text accessibilityLabel="연결됨" style={styles.connectedBadge}>연결됨 ✓</Text>}
              </View>
              {!!round && <Text style={s.hint}>{defaults.includes(item.id) ? '현재 차수 기본 멤버' : '현재 차수 기본 멤버에 포함되지 않음'}</Text>}
              {canCancelInvite && <Text style={s.hint}>{pending.recipientName}님 · 초대 수락 대기</Text>}
              {info?.id&&item.id!==(info.memberId||selfId)&&<Button variant="ghost" onPress={()=>{setOpen(false);router.push({pathname:'/account/[section]',params:{section:'report',groupId:info.id,memberId:item.id,canBlock:isConnected?'1':'0'}});}}>신고{isConnected?' · 차단':''}</Button>}
              {(canAddToRound || canDisconnect || canCancelInvite) && <View style={[s.row,{flexWrap:'wrap',justifyContent:'flex-start'}]}>
                {canAddToRound && <Button variant="ghost" busy={saving} disabled={sharingBusy} onPress={() => add({memberId:item.id})}>현재 차수에 추가</Button>}
                {canDisconnect && <Button variant="ghost" disabled={sharingBusy} onPress={() => setRemove(linked)}>회원 연결 해제</Button>}
                {canCancelInvite && <Button variant="ghost" disabled={sharingBusy} onPress={() => act(() => revokeInvitation(info.id, pending.id), '초대를 취소했어요.')}>초대 취소</Button>}
              </View>}
            </View>;
          }}/>
      </>}
    </Sheet>
  </View>;
}

const badge = {
  ...textStyles.secondary,
  borderRadius: radius.full,
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
};
const styles = StyleSheet.create({
  memberHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  ownerBadge: { ...badge, color: '#805400', backgroundColor: '#FFF1C2' },
  connectedBadge: { ...badge, color: '#17684C', backgroundColor: colors.primarySoft },
});
