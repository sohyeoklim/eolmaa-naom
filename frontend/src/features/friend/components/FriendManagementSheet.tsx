import React from 'react';
import { FlatList, Text, View } from 'react-native';
import { Avatar, Button } from '../../../shared/components/ui';
import Sheet from '../../../shared/components/ui/Sheet';
import { Banner } from '../../../shared/components/feedback';
import { spacing, textStyles } from '../../../shared/theme/tokens';

export default function FriendManagementSheet({view,friends,hiddenFriends,saving,friendBusy,error,onRetry,onClose,onOpenActions,onToggleHidden,onDelete,onBlock}:any) {
  const friend=view?.kind==='friend'?friends.find((person:any)=>person.id===view.friendId):null;
  const hidden=friend&&hiddenFriends.some((person:any)=>person.id===friend.id);
  const busy=!!saving||friendBusy;
  return <Sheet visible={!!view} title={view?.kind==='friend'?`${friend?.name||'친구'} · 더보기`:'숨긴 친구 관리'} onClose={onClose} size={view?.kind==='hidden'?'large':'content'}>
    <Banner message={error} onRetry={busy?undefined:onRetry}/>
    {view?.kind==='hidden'?<>
      <Text style={textStyles.secondary}>숨긴 친구도 기존 활동과 친구 그룹 구성은 유지돼요. 복원하면 같은 친구로 이어서 모임을 만들 수 있어요.</Text>
      <FlatList data={hiddenFriends} keyExtractor={(person:any)=>person.id} style={{flex:1,minHeight:0}} keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={textStyles.secondary}>숨긴 친구가 없어요.</Text>}
        renderItem={({item}:any)=><View style={{flexDirection:'row',alignItems:'center',gap:spacing.sm,paddingVertical:spacing.md}}>
          <Avatar name={item.name}/><View style={{flex:1}}><Text style={textStyles.label}>{item.name}</Text><Text style={textStyles.secondary}>{item.friendshipId?'회원 친구':'직접 등록한 친구'}</Text></View>
          <Button variant="ghost" busy={saving===item.id} disabled={busy} accessibilityLabel={`${item.name}님 친구 목록에 복원`} onPress={()=>onToggleHidden(item,false)}>복원</Button>
          <Button variant="ghost" disabled={busy} accessibilityLabel={`${item.name}님 숨긴 친구 더보기`} onPress={()=>onOpenActions(item,true)}>더보기</Button>
        </View>}/>
    </>:friend?<>
      <Text style={textStyles.secondary}>{hidden?'복원하면 기존 친구 기록과 활동을 그대로 이어서 사용할 수 있어요.':'목록을 정리하려면 숨기기를 사용해 보세요. 기존 활동과 친구 관계를 유지하고 언제든 복원할 수 있어요.'}</Text>
      <Button variant="ghost" busy={saving===friend.id} disabled={busy} onPress={()=>onToggleHidden(friend,!hidden)}>{hidden?'친구 목록에 복원':'친구 숨기기'}</Button>
      <Button variant="ghost" disabled={busy} onPress={()=>onDelete(friend)}>친구 목록에서 삭제</Button>
      {friend.friendshipId&&<Button variant="ghost" disabled={busy} onPress={()=>onBlock(friend)}>사용자 차단</Button>}
    </>:<Text style={textStyles.secondary}>친구 목록이 바뀌었어요. 닫고 다시 확인해 주세요.</Text>}
  </Sheet>;
}
