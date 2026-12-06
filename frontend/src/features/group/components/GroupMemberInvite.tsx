import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useAccount } from '../../account/hooks/AccountProvider';
import { useAuth } from '../../user/hooks/AuthProvider';
import Button from '../../../shared/components/ui/Button';
import { Banner, Loading } from '../../../shared/components/feedback';
import { ChoiceList, s } from './MemberControls';
const {canEditGroup}=require('../utils/shared-groups');
const {partitionFriends}=require('../../friend/utils/friend-visibility');

export default function GroupMemberInvite({event,memberId,ownerId,onClose}:any) {
  const {session}=useAuth();
  const {db,memberFriends,friendError,refreshMemberFriends,inviteGroupMember,sharingBusy,setToast}=useAccount();
  const [chosenOwner,setChosenOwner]=useState('');
  const [recipient,setRecipient]=useState('');
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const lock=useRef(false);
  const member=event.people.find((person:any)=>person.id===memberId);
  const owner=event.people.some((person:any)=>person.id===ownerId)?ownerId:chosenOwner;
  const visible=partitionFriends(memberFriends.friends.map((friend:any)=>({...friend,id:`member:${friend.id}`})),db.hiddenFriendIds).visible;
  const friends=visible.filter((friend:any)=>friend.userId!==session?.user.id&&!event.sharing?.members?.some((value:any)=>value.userId===friend.userId));
  const selected=friends.find((friend:any)=>friend.id===recipient);
  const unavailable=!canEditGroup(event)||!member||owner===memberId||event.sharing?.members?.some((value:any)=>value.memberId===memberId)||event.sharing?.invitations?.some((value:any)=>value.memberId===memberId&&value.status==='pending');

  useEffect(()=>{
    let active=true;
    refreshMemberFriends().finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[refreshMemberFriends]);

  async function send() {
    if(lock.current||unavailable||loading||friendError||!selected||!owner)return;
    lock.current=true;setSaving(true);setError('');
    try {
      await inviteGroupMember({eventId:event.id,ownerMemberId:owner,memberId,recipientId:selected.userId});
      setToast(`${selected.name}님에게 ${member.name} 멤버로 합류할 초대를 보냈어요.`);
      onClose();
    } catch(failure:any) {
      setError(failure.message||'초대를 보내지 못했어요. 다시 시도해 주세요.');
    } finally {lock.current=false;setSaving(false);}
  }

  return <>
    <Text style={s.label}>{member?.name}님으로 합류할 회원 친구를 선택하세요.</Text>
    <Text style={s.hint}>상대가 ‘받은 모임 초대’에서 수락하면 이 이름의 기존 지출·부담액을 유지한 채 모임을 조회할 수 있어요. 다른 모임이나 친구 목록의 이름은 바뀌지 않아요.</Text>
    {!event.people.some((person:any)=>person.id===ownerId)&&<View style={s.box}>
      <Text style={s.label}>기존 멤버 중 총무인 나를 선택하세요.</Text>
      <ChoiceList data={event.people.filter((person:any)=>person.id!==memberId)} value={chosenOwner} onSelect={saving?()=>{}:setChosenOwner}/>
    </View>}
    {loading?<Loading variant="line" label="회원 친구를 불러오고 있어요"/>:<>
      <Banner message={friendError} onRetry={saving?undefined:()=>{setLoading(true);refreshMemberFriends().finally(()=>setLoading(false));}}/>
      {!friendError&&<FlatList data={friends} keyExtractor={(friend:any)=>friend.id} keyboardShouldPersistTaps="handled" style={{flexShrink:1}}
        ListEmptyComponent={<Text style={s.hint}>초대할 회원 친구가 없어요. 친구 탭에서 가입 이메일로 친구를 연결한 뒤 다시 열어 주세요.</Text>}
        renderItem={({item:friend}:any)=><Pressable accessibilityRole="radio" accessibilityState={{checked:recipient===friend.id,disabled:saving||sharingBusy}}
          disabled={saving||sharingBusy} onPress={()=>{setRecipient(friend.id);setError('');}} style={[s.chip,recipient===friend.id&&s.selected]}>
          <Text style={s.label}>{recipient===friend.id?'✓ ':''}{friend.name}</Text>
        </Pressable>}/>}</>}
    {selected&&<Text style={s.hint}>모임의 ‘{member?.name}’님 ↔ 회원 친구 ‘{selected.name}’님. 같은 회원에게 보낸 다른 대기 초대가 있으면 그 초대는 취소돼요.</Text>}
    <Banner message={error||(!loading&&unavailable?'멤버의 연결 상태가 바뀌었어요. 멤버 관리에서 다시 확인해 주세요.':'')}/>
    <Button busy={saving} disabled={loading||!!friendError||sharingBusy||unavailable||!selected||!owner} onPress={send}>선택한 회원에게 초대 보내기</Button>
    <Button variant="ghost" disabled={saving||sharingBusy} onPress={onClose}>취소</Button>
  </>;
}
