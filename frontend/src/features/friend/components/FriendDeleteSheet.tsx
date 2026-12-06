import React, { useState } from 'react';
import { ScrollView, Text, TextInput } from 'react-native';
import Sheet from '../../../shared/components/ui/Sheet';
import Button from '../../../shared/components/ui/Button';
import { Banner } from '../../../shared/components/feedback';
import { s } from '../../../shared/components/workspace-ui';
const {friendDeletionPhrase}=require('../utils/friend-removal');

export default function FriendDeleteSheet({friend,busy,error,conflict,onReload,onClose,onConfirm}:any) {
  const [text,setText]=useState('');
  const phrase=friendDeletionPhrase(friend.name);
  const allowed=text===phrase&&!busy&&!conflict;
  return <Sheet visible title="친구 목록에서 삭제" onClose={onClose}>
    <ScrollView keyboardShouldPersistTaps="handled" style={{flexShrink:1}} contentContainerStyle={{gap:12}}>
      <Text style={s.body}>{friend.name}님을 친구 목록에서 삭제하려면 아래 문구를 그대로 입력해 주세요.</Text>
      <Text style={s.section}>{phrase}</Text>
      <Text style={s.muted}>잠시 목록에서만 숨기려면 취소한 뒤 ‘숨기기’를 사용해 주세요. 숨긴 친구는 기존 기록과 활동을 유지한 채 복원할 수 있어요.</Text>
      <Text style={s.muted}>{friend.friendshipId?'회원 친구 연결을 해제해요. 다시 친구가 되려면 24시간 후 친구 요청과 상대방의 수락이 필요해요. 기존 모임의 참여와 조회 권한은 유지돼요.':'친구 목록과 친구 그룹에서 빠져요.'} 기존 모임의 이름·지출·부담액·정산 기록은 유지돼요.</Text>
      {!friend.friendshipId&&<Text style={s.muted}>같은 이름으로 다시 등록해도 별도의 친구로 저장되어 예전 활동과 자동으로 합쳐지지 않아요. 나중에 이 친구가 가입하면 예전 모임과 새 모임에서 각각 ‘회원 연결 초대’가 필요해요. 회원 연결은 친구 등록과 별개로 모임마다 진행해요.</Text>}
      <TextInput accessibilityLabel="친구 삭제 확인 문구" style={s.input} value={text} onChangeText={setText} editable={!busy}
        autoCorrect={false} autoCapitalize="none" multiline placeholder="확인 문구를 입력해 주세요"/>
      <Banner message={error} onRetry={conflict&&!busy?onReload:undefined} actionLabel="최신 내역 불러오기"/>
    </ScrollView>
    <Button variant="accent" busy={busy} disabled={!allowed} onPress={()=>{if(allowed)onConfirm(text);}}>친구 목록에서 삭제</Button>
    <Button variant="ghost" disabled={busy} onPress={onClose}>취소</Button>
  </Sheet>;
}
