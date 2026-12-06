import React from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar, Button, EmptyState } from '../../../shared/components/ui';
import Sheet from '../../../shared/components/ui/Sheet';
import { Banner, InlineError } from '../../../shared/components/feedback';
import { s as fieldStyles } from '../../../shared/components/workspace-ui';
import { colors, layout, radius, spacing, textStyles } from '../../../shared/theme/tokens';

export default function FriendEntrySheet({mode,onClose,friends,friendName,setFriendName,groupName,setGroupName,groupPeople,toggleGroupPerson,onAddFriend,onAddGroup,friendNameError,groupNameError,groupPeopleError,hiddenMatches=[],onRestoreFriend,visibilityError,onRetryVisibility,saving,saveError,onRetry}:any) {
  if(!mode)return null;
  const group=mode==='group',busy=!!saving;
  const name=group?groupName:friendName;
  const error=saveError?.kind===mode&&!saveError.removeId?saveError:null;
  const submit=group?onAddGroup:onAddFriend;
  const header=<View style={s.form}>
    <Banner message={error?(error.conflict?'다른 기기에서 친구 목록이 바뀌었어요. 최신 내역을 불러온 뒤 다시 저장해 주세요.':'저장하지 못했어요. 입력 내용은 유지했어요. 다시 시도해 주세요.'):''}
      onRetry={busy?undefined:onRetry} actionLabel={error?.conflict?'최신 내역 불러오기':'다시 시도'}/>
    <View style={fieldStyles.field}><Text style={fieldStyles.label}>{group?'친구 그룹 이름':'친구 이름'}</Text>
      <TextInput accessibilityLabel={group?'친구 그룹 이름':'직접 등록할 친구 이름'} style={fieldStyles.input} value={name} onChangeText={group?setGroupName:setFriendName}
        editable={!busy} placeholder={group?'예: 동네 친구들':'이름 입력'} placeholderTextColor={colors.textSecondary} autoFocus={!group}
        onSubmitEditing={()=>{if(!busy&&name.trim()&&(!group||groupPeople.length))submit();}}/>
      <InlineError>{group?groupNameError:friendNameError}</InlineError>
    </View>
    {!group&&hiddenMatches.length>0&&<View style={s.form}>
      <Text style={s.caption}>숨긴 친구에 같은 이름이 있어요. 같은 사람이라면 복원해서 기존 활동을 이어갈 수 있어요. 다른 사람이라면 새로 등록해 주세요.</Text>
      {hiddenMatches.map((friend:any)=><Button key={friend.id} variant="ghost" busy={saving===friend.id} disabled={busy} onPress={()=>onRestoreFriend(friend)}>{friend.name} · {friend.friendshipId?'회원 친구':'직접 등록한 친구'} 복원</Button>)}
      <Banner message={visibilityError} onRetry={busy?undefined:onRetryVisibility}/>
    </View>}
    {group?<><View style={s.heading}><Text style={s.label}>함께 묶을 친구</Text><Text style={s.caption}>선택 {groupPeople.length}명 / {friends.length}명</Text></View>
      <InlineError>{groupPeopleError}</InlineError></>:<Text style={s.caption}>이름으로 저장하는 친구예요. 회원 친구와 이름이 같아도 자동으로 연결하지 않아요.</Text>}
  </View>;
  return <Sheet visible title={group?'친구 그룹 만들기':'친구 직접 등록'} onClose={onClose} size={group?'large':'content'}>
    {group?<FlatList data={friends} keyExtractor={(friend:any)=>friend.id} style={s.list} contentContainerStyle={s.listContent} keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header} ListEmptyComponent={<EmptyState title="선택할 친구가 없어요" message="이름으로 친구를 등록하거나 회원 친구를 연결한 뒤 그룹을 만들어 주세요."/>}
      renderItem={({item:friend}:any)=>{
        const selected=groupPeople.includes(friend.id);
        return <Pressable accessibilityRole="checkbox" accessibilityLabel={`${friend.name} · ${friend.friendshipId?'회원 친구':'직접 등록한 친구'}`} accessibilityState={{checked:selected,disabled:busy}}
          disabled={busy} onPress={()=>toggleGroupPerson(friend.id)} style={({pressed})=>[s.choice,selected&&s.selected,pressed&&s.pressed]}>
          <Avatar name={friend.name}/><View style={s.grow}><Text style={s.label}>{friend.name}</Text><Text style={s.caption}>{friend.friendshipId?'회원 친구':'직접 등록한 친구'}</Text></View>
          <Text style={s.label}>{selected?'✓':'선택'}</Text>
        </Pressable>;
      }}/>:<ScrollView keyboardShouldPersistTaps="handled" style={s.shortForm}>{header}</ScrollView>}
    <Button busy={saving===mode} disabled={busy||group&&!friends.length} onPress={submit}>{group?'그룹 만들기':'친구 등록'}</Button>
  </Sheet>;
}
const s=StyleSheet.create({form:{gap:spacing.md},heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.sm},label:{...textStyles.label},caption:{...textStyles.secondary},list:{flex:1,minHeight:0},shortForm:{flexGrow:0,flexShrink:1},listContent:{gap:spacing.sm,paddingBottom:spacing.md},choice:{flexDirection:'row',alignItems:'center',gap:spacing.md,padding:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button},selected:{borderColor:colors.primary,backgroundColor:colors.primarySoft},pressed:{backgroundColor:colors.surface},grow:{flex:1,minWidth:0}});
