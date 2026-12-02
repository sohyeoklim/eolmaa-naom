import React from 'react';
import {FlatList,Text,View} from 'react-native';
import { Banner, Loading } from '../UX';
import Button from './ui/Button';
import {s} from './RoundControls';
import {useAccount} from '../src/workspace/AccountProvider';

export default function InvitationInbox(){
  const {sharing,sharingError,sharingBusy,sharingRefreshing,refreshSharing,respondInvitation,setToast}=useAccount();
  async function reload() {
    const refreshed=await refreshSharing();
    if(refreshed)setToast('공유 모임과 초대를 새로고침했어요.');
    else setToast('공유 모임과 초대를 불러오지 못했어요.','error');
  }
  async function respond(invite:{id:string;groupName:string},accept:boolean) {
    try {
      await respondInvitation(invite.id,accept);
      setToast(accept?`‘${invite.groupName}’에 합류했어요.`:'모임 초대를 거절했어요.');
    } catch(failure:any) { setToast(failure.message||'모임 초대를 처리하지 못했어요.','error'); }
  }
  return <View style={s.box}>
    {sharingError ? <Banner message={sharingError} onRetry={sharingRefreshing?undefined:reload}/>
      : <Button variant="ghost" busy={sharingRefreshing} disabled={sharingBusy} onPress={reload}>공유 모임·초대 새로고침</Button>}
    {sharingBusy&&!sharingRefreshing&&<Loading variant="line" label="모임 초대를 처리하고 있어요"/>}
    {!!sharing.invitations.length&&<><Text style={s.title}>받은 모임 초대</Text><FlatList scrollEnabled={false} data={sharing.invitations} keyExtractor={(item:any)=>item.id} renderItem={({item})=><View style={s.card}><Text style={s.title}>{item.groupName}</Text><Text style={s.hint}>{item.ownerName}님의 초대 · {item.memberName} 멤버로 참여</Text><Text style={s.hint}>수락하면 이 모임의 지출·멤버·정산 내역을 조회할 수 있어요. 입력과 수정은 총무만 할 수 있어요.</Text><Text style={s.hint}>유효기간 · {new Date(item.expiresAt).toLocaleDateString('ko-KR')}</Text><View style={s.row}><Button disabled={sharingBusy} onPress={()=>respond(item,true)}>수락</Button><Button variant="ghost" disabled={sharingBusy} onPress={()=>respond(item,false)}>거절</Button></View></View>}/></>}
  </View>;
}
