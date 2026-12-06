import React, { useState } from 'react';
import { FlatList, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { Avatar, Button } from '../../../shared/components/ui';
import Sheet from '../../../shared/components/ui/Sheet';
import { Banner } from '../../../shared/components/feedback';
import FriendEntrySheet from './FriendEntrySheet';
import { colors, layout, spacing, textStyles } from '../../../shared/theme/tokens';
const { splitFriends }=require('../utils/member-friends');

export default function FriendsList({db,friends,allFriends=friends,hiddenFriends=[],friendBusy,friendName,setFriendName,groupName,setGroupName,groupPeople,toggleGroupPerson,onAddFriend,onAddGroup,onOpenFriend,onDeleteGroup,onOpenFriendActions,onShowHidden,onRestoreFromEditor,visibilityError,onRetryVisibility,friendNameError,groupNameError,groupPeopleError,saving,saveError,onRetry,editor,onOpenEditor,onCloseEditor}:any) {
  const {members,saved}=splitFriends(friends);
  const sections=[{title:'친구 그룹',kind:'group',data:db.groups},{title:'회원 친구',kind:'member',data:members},{title:'직접 등록한 친구',kind:'friend',data:saved}];
  const [groupId,setGroupId]=useState('');
  const group=db.groups.find((value:any)=>value.id===groupId);
  const detailMembers=group?.people.map((id:string)=>allFriends.find((friend:any)=>friend.id===id)||{id,name:'연결이 해제된 친구',unavailable:true})||[];
  return <>
    <SectionList sections={sections} keyExtractor={item=>item.id} stickySectionHeadersEnabled={false} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled"
      ListHeaderComponent={<Banner message={visibilityError} onRetry={saving?undefined:onRetryVisibility}/>}
      renderSectionHeader={({section})=><View style={s.sectionHeading}>
        <View style={s.heading}><Text accessibilityRole="header" style={[s.title,s.grow]}>{section.title} · {section.data.length}</Text>
          {section.kind!=='member'&&<Button variant="ghost" disabled={!!saving||friendBusy} accessibilityLabel={section.kind==='group'?'친구 그룹 만들기':'친구 직접 등록'} onPress={()=>onOpenEditor(section.kind)}>{section.kind==='group'?'＋ 만들기':'＋ 등록'}</Button>}
        </View>
        {saveError?.kind===section.kind&&saveError.removeId&&<Banner message={saveError.conflict?'다른 기기에서 목록이 바뀌었어요. 최신 목록을 불러온 뒤 다시 확인해 주세요.':'삭제하지 못했어요. 다시 시도해 주세요.'} onRetry={saving?undefined:onRetry} actionLabel={saveError.conflict?'최신 내역 불러오기':'다시 시도'}/>}
      </View>}
      renderItem={({item,section})=><View style={s.row}>
        <Avatar name={item.name}/>
        <View style={s.grow}>
          {section.kind==='group'?<Pressable accessibilityRole="button" accessibilityLabel={`${item.name}, ${item.people.length}명, 그룹 멤버 보기`} onPress={()=>setGroupId(item.id)} style={s.open}>
            <Text numberOfLines={1} style={s.name}>{item.name} · {item.people.length}명 ›</Text>
          </Pressable>:<><Pressable accessibilityRole="link" onPress={()=>onOpenFriend(item.id)} style={s.open}><Text style={s.name}>{item.name} ›</Text></Pressable>
            <Text style={s.caption}>{item.friendshipId?'회원 친구 · 연결됨':'직접 등록한 친구'}</Text></>}
        </View>
        <View style={s.actions}>{section.kind==='group'?<Button variant="ghost" busy={saving===item.id} disabled={!!saving} onPress={()=>onDeleteGroup(item)}>삭제</Button>:<>
          <Button variant="ghost" disabled={!!saving||friendBusy} accessibilityLabel={`${item.name}님 친구 더보기`} onPress={()=>onOpenFriendActions(item)}>더보기</Button></>}
        </View>
      </View>}
      renderSectionFooter={({section})=><View style={s.sectionEnd}>{!section.data.length&&<Text style={s.caption}>{section.kind==='group'?'함께 만나는 친구를 그룹으로 묶어 보세요.':section.kind==='member'?'표시할 회원 친구가 없어요. 친구 요청에서 추가하거나 숨긴 친구를 복원할 수 있어요.':'표시할 직접 등록 친구가 없어요. 새로 등록하거나 숨긴 친구를 복원할 수 있어요.'}</Text>}</View>}
      ListFooterComponent={<Button variant="ghost" disabled={!!saving||friendBusy} onPress={onShowHidden}>숨긴 친구 관리 · {hiddenFriends.length}명</Button>}/>
    <FriendEntrySheet mode={editor} onClose={onCloseEditor} friends={friends} friendName={friendName} setFriendName={setFriendName} groupName={groupName} setGroupName={setGroupName}
      groupPeople={groupPeople} toggleGroupPerson={toggleGroupPerson} onAddFriend={onAddFriend} onAddGroup={onAddGroup} friendNameError={friendNameError} groupNameError={groupNameError} groupPeopleError={groupPeopleError}
      hiddenMatches={hiddenFriends.filter((friend:any)=>friend.name===friendName.trim())} onRestoreFriend={onRestoreFromEditor}
      visibilityError={visibilityError} onRetryVisibility={onRetryVisibility} saving={saving} saveError={saveError} onRetry={onRetry}/>
    <Sheet visible={!!group} title={group?.name||'친구 그룹'} onClose={()=>{if(!saving)setGroupId('');}} size="large">
      <Text style={s.caption}>그룹 멤버 {detailMembers.length}명</Text>
      <FlatList data={detailMembers} keyExtractor={(friend:any)=>friend.id} style={s.detailList} renderItem={({item:friend}:any)=><View style={s.row}><Avatar name={friend.name}/><View style={s.grow}><Text style={s.name}>{friend.name}</Text><Text style={s.caption}>{friend.unavailable?'현재 친구 목록에서 찾을 수 없어요.':`${friend.friendshipId?'회원 친구':'직접 등록한 친구'}${hiddenFriends.some((person:any)=>person.id===friend.id)?' · 숨긴 친구':''}`}</Text></View></View>}/>
    </Sheet>
  </>;
}
const s=StyleSheet.create({content:{padding:spacing.xl,paddingBottom:layout.pageBottom,maxWidth:layout.content,width:'100%',alignSelf:'center'},sectionHeading:{gap:spacing.sm,marginBottom:spacing.xs},heading:{flexDirection:'row',alignItems:'center',gap:spacing.sm,minHeight:layout.touch},title:{...textStyles.label},row:{flexDirection:'row',alignItems:'center',gap:spacing.md,paddingVertical:spacing.sm,borderBottomWidth:layout.border,borderColor:colors.border},grow:{flex:1,minWidth:0,gap:spacing.xs},name:{...textStyles.label},caption:{...textStyles.secondary},sectionEnd:{paddingVertical:spacing.md,marginBottom:spacing.xl},open:{minHeight:layout.touch,justifyContent:'center'},actions:{gap:spacing.xs},detailList:{flex:1,minHeight:0}});
