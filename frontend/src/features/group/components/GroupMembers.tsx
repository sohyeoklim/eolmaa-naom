import React, { useEffect, useRef, useState } from 'react';
import {useRouter} from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../../user/hooks/AuthProvider';
import Sheet from '../../../shared/components/ui/Sheet';
import Button from '../../../shared/components/ui/Button';
import {s} from './MemberControls';
import {useAccount,useAccountRefreshBlock} from '../../account/hooks/AccountProvider';
import ClosedGroupJoinLink from './ClosedGroupJoinLink';
import GroupMemberInvite from './GroupMemberInvite';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';
import { Banner } from '../../../shared/components/feedback';
import { useDisconnectRequests } from '../hooks/useDisconnectRequests';
const {canEditGroup}=require('../utils/shared-groups');

export default function GroupMembers({event,onChange,onFinish,onReport,finishing=false,disabled=false}:any) {
  const router=useRouter();
  const {session}=useAuth();
  const {revokeInvitation,removeSharedMember,sharingBusy,sharingRefreshing,refreshSharing,setToast}=useAccount();
  const [panel,setPanel]=useState<string|null>(null);
  const open=panel!==null;
  useEffect(()=>{if(disabled)setPanel(null);},[disabled]);
  useAccountRefreshBlock(open);
  const [adding,setAdding]=useState(false);
  const [name,setName]=useState('');
  const [remove,setRemove]=useState<any>(null);
  const [inviteMember,setInviteMember]=useState('');
  const [saving,setSaving]=useState(false);
  const [disconnectAction,setDisconnectAction]=useState<any>(null);
  const saveLock=useRef(false);
  const info=event.sharing,manager=canEditGroup(event),canAdd=manager&&!event.closed;
  const disconnect=useDisconnectRequests(info?.id,panel==='members');
  const selfId=session?.user.id ? `self:${session.user.id}` : undefined;
  const ownerId=manager ? (info?.memberId ?? selfId) : info?.ownerMemberId;
  const addingMember=canAdd&&adding;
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
      },'모임에 멤버를 추가했어요.');
      if(success){setName('');setAdding(false);}
    } finally { saveLock.current=false;setSaving(false); }
  }

  function close() {
    if (saving || sharingBusy || disconnect.busy) return;
    if (disconnectAction) {
      setDisconnectAction(null);
    } else if (inviteMember) {
      setInviteMember('');
    } else if (remove) {
      setRemove(null);
    } else if (addingMember) {
      setAdding(false);
      setName('');
    } else {
      setAdding(false);
      setName('');
      setPanel(null);
    }
  }

  return <>
    <View style={styles.headerActions}>
      {canAdd&&<Button variant="ghost" style={styles.finishButton} busy={finishing} disabled={disabled} onPress={onFinish}>{event.type==='여행'?'여행 끝내기':'모임 끝내기'}</Button>}
      <Pressable accessibilityRole="button" accessibilityLabel="모임 관리 메뉴" accessibilityState={{expanded:open,disabled}} disabled={disabled} onPress={()=>setPanel('menu')} style={styles.menuButton}><Ionicons name="ellipsis-horizontal" size={layout.iconLarge} color={colors.textPrimary}/></Pressable>
    </View>
    <Sheet visible={open} title={panel==='menu'?'모임 관리':panel==='link'?'모임 합류 링크':disconnectAction?(disconnectAction.kind==='request'?'연결 해제를 요청할까요?':disconnectAction.kind==='approve'?'연결 해제를 승인할까요?':'연결 해제 요청을 거절할까요?'):inviteMember?'회원 연결 초대':remove?'회원 연결을 해제할까요?':addingMember?'멤버 추가':'멤버 관리'} onClose={close}>
      {panel==='menu'?<>
        <Button variant="ghost" onPress={()=>setPanel('members')}>멤버 관리 · {event.people.length}명</Button>
        {manager&&event.closed&&<Button variant="ghost" onPress={()=>setPanel('link')}>모임 합류 링크</Button>}
        {info?.id&&!manager&&onReport&&<Button variant="ghost" disabled={disabled} onPress={()=>{setPanel(null);onReport();}}>모임 내용 신고</Button>}
      </>:panel==='link'?<ClosedGroupJoinLink event={event} embedded/>:<>
      <Banner message={disconnect.error} onRetry={disconnect.busy?undefined:disconnect.reload}/>
      {inviteMember?<GroupMemberInvite key={inviteMember} event={event} memberId={inviteMember} ownerId={ownerId} onClose={()=>setInviteMember('')}/>:disconnectAction?<View style={s.box}>
        <Text style={s.label}>{disconnectAction.kind==='request'?personName(info.memberId):personName(disconnectAction.request.memberId)}님</Text>
        <Text style={s.hint}>{disconnectAction.kind==='request'?'총무에게 회원 연결 해제를 요청해요. 승인 전까지는 현재 연결과 조회 권한이 유지돼요.':disconnectAction.kind==='approve'?'승인하면 이 계정의 모임 조회 권한을 해제해요.':'거절하면 현재 회원 연결과 조회 권한이 유지돼요.'}</Text>
        <Text style={s.hint}>이름과 기존 지출·부담액·정산 기록은 그대로 유지돼요.</Text>
        {disconnectAction.kind!=='request'&&<Text style={s.hint}>요청 계정 · {disconnectAction.request.requesterName}</Text>}
        <Button busy={disconnect.busy} onPress={async()=>{
          try{
            const result=disconnectAction.kind==='request'?await disconnect.request():await disconnect.decide(disconnectAction.request.id,disconnectAction.kind==='approve');
            const messages:any={pending:'연결 해제를 요청했어요. 총무의 승인을 기다려 주세요.',approved:'회원 연결 해제를 승인했어요.',rejected:'연결 해제 요청을 거절했어요.',cancelled:'회원 연결 상태가 바뀌어 요청을 종료했어요. 다시 확인해 주세요.'};
            setToast(messages[result.status]||'요청 상태를 확인했어요.');setDisconnectAction(null);
          }catch(error:any){setToast(error.message||'연결 해제 요청을 처리하지 못했어요. 다시 시도해 주세요.','error');}
        }}>{disconnectAction.kind==='request'?'연결 해제 요청':disconnectAction.kind==='approve'?'승인하고 연결 해제':'요청 거절'}</Button>
        <Button variant="ghost" disabled={disconnect.busy} onPress={close}>취소</Button>
      </View>:remove?<View style={s.box}>
        <Text style={s.hint}>{personName(remove.memberId)}님의 조회 권한을 해제해요. 이름과 기존 지출·부담액은 그대로 유지돼요.</Text>
        <Button busy={sharingBusy} onPress={async()=>{if(await act(()=>removeSharedMember(info.id,remove.userId),'회원 연결을 해제했어요.'))setRemove(null);}}>연결 해제</Button>
        <Button variant="ghost" disabled={sharingBusy} onPress={()=>setRemove(null)}>취소</Button>
      </View>:addingMember?<View style={s.box}>
        <Text style={s.label}>이름</Text>
        <TextInput accessibilityLabel="새 멤버 이름" autoFocus style={s.input} value={name} onChangeText={setName} editable={!saving}
          placeholder="추가할 멤버 이름" returnKeyType="done" onSubmitEditing={()=>{if(name.trim()&&!sharingBusy)add({name});}}/>
        <Button busy={saving} disabled={sharingBusy||!name.trim()} onPress={()=>add({name})}>추가</Button>
        <Button variant="ghost" disabled={saving} onPress={close}>취소</Button>
      </View>:<>
        {!manager&&<><Text style={s.hint}>총무 {info?.ownerName}님이 기록하는 공유 모임이에요. 멤버는 조회만 할 수 있어요.</Text><Button variant="ghost" busy={sharingRefreshing} onPress={reload}>최신 내역 새로고침</Button></>}
        {canAdd&&<Button variant="ghost" disabled={saving||sharingBusy} onPress={()=>setAdding(true)}>멤버 추가</Button>}
        <FlatList style={{flexShrink:1,minHeight:0}} data={event.people} keyExtractor={(person:any)=>person.id} keyboardShouldPersistTaps="handled"
          ListHeaderComponent={<View style={s.box}><Text style={s.hint}>부담하지 않는 사람은 지출의 ‘함께 나눌 멤버’에서 제외하세요. 과거 지출은 바뀌지 않아요.</Text></View>}
          renderItem={({item}) => {
            const linked = info?.members?.find((member: any) => member.memberId === item.id);
            const pending = info?.invitations?.find((invitation: any) => invitation.memberId === item.id && invitation.status === 'pending');
            const isOwner = ownerId === item.id;
            const isViewer = !manager && info?.memberId === item.id;
            const disconnectRequest=disconnect.data?.requests?.find((request:any)=>request.memberId===item.id);
            const pendingDisconnect=disconnectRequest?.status==='pending';
            const isConnected = isOwner || linked || isViewer || info?.connectedMemberIds?.includes(item.id);
            const canDisconnect = manager && !isOwner && Boolean(linked) && !pendingDisconnect && disconnect.data?.role==='owner' && !disconnect.error;
            const canCancelInvite = manager && Boolean(pending);
            return <View style={s.card}>
              <View style={styles.memberHeading}>
                <Text style={s.label}>{item.name}</Text>
                {isViewer && <Text accessibilityLabel="본인" style={styles.selfBadge}>본인</Text>}
                {isOwner && <Text style={styles.ownerBadge}>총무</Text>}
                {Boolean(isConnected) && <Text accessibilityLabel="연결됨" style={styles.connectedBadge}>연결됨 ✓</Text>}
                {!isConnected && <Text accessibilityLabel="직접 등록 멤버" style={styles.selfBadge}>직접 등록 멤버</Text>}
                {manager&&!isConnected&&!pending&&<Button variant="ghost" disabled={sharingBusy} accessibilityLabel={`${item.name}님 회원 연결 초대`} onPress={()=>setInviteMember(item.id)}>회원 연결 초대</Button>}
              </View>
              {canCancelInvite && <Text style={s.hint}>{pending.recipientName}님 · 초대 수락 대기</Text>}
              {isViewer&&<View style={s.box}>
                {pendingDisconnect?<Text style={s.hint}>연결 해제 요청 · 총무 승인 대기 중</Text>:<>
                  {disconnectRequest?.status==='rejected'&&<Text style={s.hint}>총무가 연결 해제 요청을 거절했어요. 현재 연결은 유지돼요.</Text>}
                  <Button variant="ghost" disabled={disconnect.busy||!disconnect.data||!!disconnect.error} onPress={()=>setDisconnectAction({kind:'request'})}>연결 해제 요청</Button>
                </>}
              </View>}
              {manager&&disconnect.data?.role==='owner'&&pendingDisconnect&&<View style={s.box}>
                <Text style={s.hint}>연결 해제 요청 · 계정 {disconnectRequest.requesterName}</Text>
                <View style={[s.row,{flexWrap:'wrap',justifyContent:'flex-start'}]}>
                  <Button variant="ghost" disabled={disconnect.busy} onPress={()=>setDisconnectAction({kind:'approve',request:disconnectRequest})}>연결 해제 승인</Button>
                  <Button variant="ghost" disabled={disconnect.busy} onPress={()=>setDisconnectAction({kind:'reject',request:disconnectRequest})}>요청 거절</Button>
                </View>
              </View>}
              {info?.id&&isConnected&&item.id!==(info.memberId||selfId)&&<Button variant="ghost" onPress={()=>{setPanel(null);router.push({pathname:'/account/[section]',params:{section:'report',groupId:info.id,memberId:item.id,canBlock:'1'}});}}>신고 · 차단</Button>}
              {(canDisconnect || canCancelInvite) && <View style={[s.row,{flexWrap:'wrap',justifyContent:'flex-start'}]}>
                {canDisconnect && <Button variant="ghost" disabled={sharingBusy} onPress={() => setRemove(linked)}>회원 연결 해제</Button>}
                {canCancelInvite && <Button variant="ghost" disabled={sharingBusy} onPress={() => act(() => revokeInvitation(info.id, pending.id), '초대를 취소했어요.')}>초대 취소</Button>}
              </View>}
            </View>;
          }}/>
      </>}
      </>}
    </Sheet>
  </>;
}

const badge = {
  ...textStyles.secondary,
  borderRadius: radius.full,
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
};
const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  menuButton: { minWidth: layout.touch, minHeight: layout.touch, alignItems: 'center', justifyContent: 'center' },
  finishButton: { minHeight: layout.touch, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderWidth: layout.border, borderColor: colors.border, backgroundColor: colors.surface },
  memberHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  ownerBadge: { ...badge, color: '#805400', backgroundColor: '#FFF1C2' },
  connectedBadge: { ...badge, color: '#17684C', backgroundColor: colors.primarySoft },
  selfBadge: { ...badge, color: colors.textPrimary, backgroundColor: colors.surface },
});
