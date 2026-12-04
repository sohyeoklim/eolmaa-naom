import React, { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAccount, useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import { uid, confirm } from '../../shared/utils/workspace';
import FriendsList from '../../features/friend/components/FriendsList';
import MemberFriendRequests from '../../features/friend/components/MemberFriendRequests';
export default function FriendsScreen() {
 const { db, commitAccount, availableFriends, friendBusy, memberFriendAction, refreshMemberFriends, loadData, setToast } = useAccount();
 const router = useRouter();
 const [friendName,setFriendName]=useState(''), [groupName,setGroupName]=useState(''), [groupPeople,setGroupPeople]=useState([]);
 const [submitted,setSubmitted]=useState({});
 const [saving,setSaving]=useState('');
 useAccountRefreshBlock(!!friendName||!!groupName||groupPeople.length>0||!!saving);
 const [saveError,setSaveError]=useState(null);
 const saveLock=useRef(false);
 const people=groupPeople.filter(id=>availableFriends.some(friend=>friend.id===id));
 const toggle=(arr,id)=>arr.includes(id)?arr.filter(x=>x!==id):[...arr,id];
 useFocusEffect(useCallback(() => { refreshMemberFriends(); }, [refreshMemberFriends]));
 const removeFriend = person => {
  if (person.friendshipId) {
   return confirm('친구 연결을 해제할까요?', '다음 모임에서 다시 자동 초대하려면 친구를 연결해 주세요.', async () => {
    try {
     if(await memberFriendAction(`/requests/${encodeURIComponent(person.friendshipId)}/remove`, {}))setToast('친구 연결을 해제했어요.');
    } catch { setToast('친구 연결을 해제하지 못했어요.','error'); }
   });
  }
  return confirm('친구 삭제','기존 모임의 참여 기록은 유지됩니다.',()=>remove('friend',person.id));
 };

 async function remove(kind,id) {
   if(saveLock.current)return;
   saveLock.current=true;
   setSaving(id);
   setSaveError(null);
   const group=kind==='group';
   try {
     await commitAccount(latest=>group
       ? {...latest,groups:latest.groups.filter(item=>item.id!==id)}
       : {...latest,friends:latest.friends.filter(item=>item.id!==id),groups:latest.groups.map(item=>({...item,people:item.people.filter(personId=>personId!==id)}))});
     setToast(group?'친구 그룹을 삭제했어요.':'저장한 친구를 삭제했어요.');
   } catch(failure) {
     setToast(failure.status===409?'최신 기록을 다시 불러온 뒤 삭제해 주세요.':'삭제하지 못했어요. 다시 시도해 주세요.','error');
     setSaveError({kind,removeId:id,conflict:failure.status===409});
   } finally { saveLock.current=false;setSaving(''); }
 }

 async function save(kind) {
   if(saveLock.current)return;
   setSubmitted(current=>({...current,[kind]:true}));
   setSaveError(null);
   const group=kind==='group';
   const input=group?groupName:friendName;
   const name=input.trim();
   if(!name||(group&&!people.length)) {
     setToast(!name?(group?'친구 그룹 이름을 입력해 주세요.':'친구 이름을 입력해 주세요.'):'친구를 한 명 이상 선택해 주세요.','error');
     return;
   }
   saveLock.current=true;
   setSaving(kind);
   try {
     await commitAccount(latest=>group
       ? {...latest,groups:[...latest.groups,{id:uid(),name,people}]}
       : {...latest,friends:[...latest.friends,{id:uid(),name}]});
     if(group) {
       setGroupName(current=>current===input?'':current);
       setGroupPeople(current=>current===groupPeople?[]:current);
     } else setFriendName(current=>current===input?'':current);
     setSubmitted(current=>({...current,[kind]:false}));
     setToast(group?'친구 그룹을 저장했어요.':`${name}님을 친구로 저장했어요.`);
   } catch(failure) {
     setSaveError({kind,conflict:failure.status===409});
     setToast(failure.status===409?'최신 기록을 다시 불러온 뒤 저장해 주세요.':'저장하지 못했어요. 다시 시도해 주세요.','error');
   }
   finally { saveLock.current=false; setSaving(''); }
 }

 const retry=()=>saveError.conflict
   ? confirm('최신 내역을 불러올까요?','작성 중인 이름과 친구 선택이 초기화돼요.',loadData)
   : saveError.removeId?remove(saveError.kind,saveError.removeId):save(saveError.kind);
 return <FriendsList db={db} friends={availableFriends} header={<MemberFriendRequests/>} friendBusy={friendBusy} friendName={friendName} setFriendName={setFriendName} groupName={groupName} setGroupName={setGroupName} groupPeople={people} toggleGroupPerson={id=>setGroupPeople(current=>toggle(current,id))}
 friendNameError={submitted.friend&&!friendName.trim()?'친구 이름을 입력해 주세요.':''}
 groupNameError={submitted.group&&!groupName.trim()?'친구 그룹 이름을 입력해 주세요.':''}
 groupPeopleError={submitted.group&&!people.length?'친구를 한 명 이상 선택해 주세요.':''}
 saving={saving} saveError={saveError} onRetry={retry}
 onOpenFriend={id=>router.push({pathname:'/friend/[id]',params:{id}})}
 onAddFriend={()=>save('friend')}
 onDeleteFriend={removeFriend}
 onAddGroup={()=>save('group')}
 onDeleteGroup={g=>confirm('친구 그룹 삭제','저장된 친구 그룹을 삭제합니다.',()=>remove('group',g.id))}
 />;
}
