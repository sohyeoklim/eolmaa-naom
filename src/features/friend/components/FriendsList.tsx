import React from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { Avatar, Button } from '../../../shared/components/ui';
import { Field, Chips } from '../../../shared/components/workspace-ui';
import { Banner, InlineError } from '../../../shared/components/feedback';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';

export default function FriendsList({db,friends,header,friendBusy,friendName,setFriendName,groupName,setGroupName,groupPeople,toggleGroupPerson,onAddFriend,onAddGroup,onOpenFriend,onDeleteFriend,onDeleteGroup,friendNameError,groupNameError,groupPeopleError,saving,saveError,onRetry}:any) {
  const sections=[{title:'자주 만나는 친구',kind:'friend',data:friends},{title:'친구 그룹',kind:'group',data:db.groups}];
  const choices = friends.map((friend: any) => friend.friendshipId ? { ...friend, name: `${friend.name} · 회원` } : friend);
  return <SectionList sections={sections} keyExtractor={item=>item.id} stickySectionHeadersEnabled={false} contentContainerStyle={s.content} ListHeaderComponent={header} keyboardShouldPersistTaps="handled"
    renderSectionHeader={({section}) => <View style={s.form}>
      <Text style={s.title}>{section.title}</Text>
      {saveError?.kind===section.kind&&<Banner message={saveError.conflict?'다른 기기에서 내역이 바뀌었어요. 최신 친구 목록을 확인해 주세요.':saveError.removeId?'삭제하지 못했어요. 연결을 확인하고 다시 시도해 주세요.':'서버에 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'}
        onRetry={onRetry} actionLabel={saveError.conflict?'최신 내역 불러오기':'다시 시도'}/>}
      {section.kind === 'friend' ? <>
        <Field label="친구 이름" value={friendName} onChangeText={setFriendName} placeholder="이름 입력" error={friendNameError}/>
        <Button busy={saving==='friend'} disabled={!!saving} onPress={onAddFriend}>이름으로 친구 저장</Button>
      </> : <>
        <Field label="친구 그룹 이름" value={groupName} onChangeText={setGroupName} placeholder="예: 동네 친구들" error={groupNameError}/>
        <Chips people={choices} selected={groupPeople} toggle={toggleGroupPerson}/>
        <InlineError>{groupPeopleError}</InlineError>
        <Button busy={saving==='group'} disabled={!!saving} onPress={onAddGroup}>친구 그룹 저장</Button>
      </>}
    </View>}
    renderItem={({item,section}) => <View style={s.row}>
      <Avatar name={item.name}/>
      <View style={s.grow}>
        {section.kind === 'friend' ? <>
          <Pressable accessibilityRole="link" onPress={() => onOpenFriend(item.id)}><Text style={s.name}>{item.name} ›</Text></Pressable>
          <Text style={s.caption}>{item.friendshipId ? '회원 연결됨' : '이름으로 저장'}</Text>
        </> : <>
          <Text style={s.name}>{item.name}</Text>
          <Text style={s.caption}>{item.people.map((id: string) => friends.find((person: any) => person.id === id)?.name).filter(Boolean).join(', ')}</Text>
        </>}
      </View>
      <Button variant="ghost" busy={saving===item.id} disabled={!!saving||Boolean(item.friendshipId && friendBusy)}
        onPress={() => section.kind === 'friend' ? onDeleteFriend(item) : onDeleteGroup(item)}>{item.friendshipId ? '연결 해제' : '삭제'}</Button>
    </View>}
    renderSectionFooter={({section})=><View style={s.sectionEnd}>{!section.data.length&&<Text style={s.caption}>{section.kind==='friend'?'자주 만나는 친구를 저장하면 새 모임에서 바로 선택할 수 있어요.':'자주 만나는 친구를 친구 그룹으로 묶으면 새 모임에 한 번에 추가할 수 있어요.'}</Text>}</View>}
  />;
}
const s=StyleSheet.create({content:{padding:spacing.xl,paddingBottom:layout.pageBottom,maxWidth:layout.content,width:'100%',alignSelf:'center'},form:{padding:spacing.lg,gap:spacing.md,backgroundColor:colors.surface,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,marginBottom:spacing.md},title:{...textStyles.label},row:{flexDirection:'row',alignItems:'center',gap:spacing.md,paddingVertical:spacing.md,borderBottomWidth:layout.border,borderColor:colors.border},grow:{flex:1,gap:spacing.xs},name:{...textStyles.label},caption:{...textStyles.secondary},sectionEnd:{paddingVertical:spacing.md,marginBottom:spacing.xl}});
