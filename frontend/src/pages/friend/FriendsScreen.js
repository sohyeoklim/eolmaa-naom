import React, { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Keyboard } from 'react-native';
import { useAccount, useAccountRefreshBlock } from '../../features/account/hooks/AccountProvider';
import { uid, confirm } from '../../shared/utils/workspace';
import FriendsList from '../../features/friend/components/FriendsList';
import FriendDeleteSheet from '../../features/friend/components/FriendDeleteSheet';
import FriendManagementSheet from '../../features/friend/components/FriendManagementSheet';
const {friendDeletionPhrase,removeSavedFriend}=require('../../features/friend/utils/friend-removal');
const {partitionFriends,setFriendHidden}=require('../../features/friend/utils/friend-visibility');
export default function FriendsScreen() {
 const { db, commitAccount, availableFriends, friendBusy, memberFriendAction, refreshMemberFriends, loadData, setToast } = useAccount();
 const router = useRouter();
 const [friendName,setFriendName]=useState(''), [groupName,setGroupName]=useState(''), [groupPeople,setGroupPeople]=useState([]);
 const [submitted,setSubmitted]=useState({});
 const [saving,setSaving]=useState('');
 const [editor,setEditor]=useState(null);
 const [deletingFriend,setDeletingFriend]=useState(null);
 const [deleteError,setDeleteError]=useState('');
 const [management,setManagement]=useState(null);
 const [visibilityFailure,setVisibilityFailure]=useState(null);
 const {visible:visibleFriends,hidden:hiddenFriends}=partitionFriends(availableFriends,db.hiddenFriendIds);
 useAccountRefreshBlock(!!editor||!!management||!!deletingFriend||!!friendName||!!groupName||groupPeople.length>0||!!saving);
 const [saveError,setSaveError]=useState(null);
 const saveLock=useRef(false);
 const closeEditor=()=>{if(saveLock.current)return;Keyboard.dismiss();setEditor(null);};
 const openEditor=kind=>{if(saveLock.current)return;setSubmitted(current=>({...current,[kind]:false}));setEditor(kind);};
 const people=groupPeople.filter(id=>visibleFriends.some(friend=>friend.id===id));
 const toggle=(arr,id)=>arr.includes(id)?arr.filter(x=>x!==id):[...arr,id];
 useFocusEffect(useCallback(() => { refreshMemberFriends(); }, [refreshMemberFriends]));
 const removeFriend = person => {
  if(!person||saveLock.current||friendBusy)return;
  setManagement(null);setDeleteError('');setSaveError(null);setDeletingFriend(person);
 };
 const openFriendActions=(person,returnToHidden=false)=>{if(!saveLock.current&&!friendBusy)setManagement({kind:'friend',friendId:person.id,returnToHidden});};
 const closeManagement=()=>{if(!saveLock.current&&!friendBusy)setManagement(current=>current?.returnToHidden?{kind:'hidden'}:null);};
 async function toggleHidden(person,hidden) {
  if(!person||saveLock.current||friendBusy)return false;
  saveLock.current=true;setSaving(person.id);setVisibilityFailure(null);
  try {
   await commitAccount(latest=>{
    if(!person.friendshipId&&!latest.friends.some(friend=>friend.id===person.id))throw Error('친구 목록이 바뀌었어요. 최신 내역을 확인해 주세요.');
    return setFriendHidden(latest,person.id,hidden);
   });
   setToast(hidden?`${person.name}님을 숨겼어요. 숨긴 친구 관리에서 복원할 수 있어요.`:`${person.name}님을 친구 목록에 복원했어요.`);
   setManagement(current=>current?.kind==='friend'?(current.returnToHidden?{kind:'hidden'}:null):current);
   return true;
  } catch(failure){
   const message=failure.status===409?'다른 기기에서 목록이 바뀌었어요. 최신 내역을 불러온 뒤 다시 시도해 주세요.':failure.message||'친구 목록 변경을 저장하지 못했어요. 다시 시도해 주세요.';
   setVisibilityFailure({person,hidden,conflict:failure.status===409,message});setToast(message,'error');return false;
  } finally {saveLock.current=false;setSaving('');}
 }
 async function retryVisibility() {
  if(saveLock.current||!visibilityFailure)return;
  if(!visibilityFailure.conflict)return toggleHidden(visibilityFailure.person,visibilityFailure.hidden);
  saveLock.current=true;setSaving(visibilityFailure.person.id);
  try {await loadData();setVisibilityFailure(null);setToast('최신 친구 목록을 불러왔어요. 숨기기 또는 복원을 다시 선택해 주세요.');}
  catch(failure){setToast(failure.message||'친구 목록을 불러오지 못했어요.','error');}
  finally{saveLock.current=false;setSaving('');}
 }
 async function restoreFromEditor(person) {
  if(await toggleHidden(person,false)){setFriendName('');setEditor(null);Keyboard.dismiss();}
 }
 const closeDelete=()=>{if(!saveLock.current&&!friendBusy){Keyboard.dismiss();setDeletingFriend(null);setDeleteError('');setSaveError(null);}};
 async function confirmFriendDeletion(text) {
  if(!deletingFriend||text!==friendDeletionPhrase(deletingFriend.name)||saveLock.current||friendBusy||saveError?.conflict)return;
  if(!deletingFriend.friendshipId){if(await remove('friend',deletingFriend.id,text))closeDelete();return;}
  saveLock.current=true;setSaving(deletingFriend.id);setDeleteError('');
  try {
   if(await memberFriendAction(`/requests/${encodeURIComponent(deletingFriend.friendshipId)}/remove`,{})){
    setToast('친구 목록에서 삭제했어요.');setDeletingFriend(null);
   }
  } catch(failure){setDeleteError(failure.message||'친구 연결을 해제하지 못했어요. 다시 시도해 주세요.');}
  finally{saveLock.current=false;setSaving('');}
 }
 const blockFriend = person => confirm(`${person.name}님을 차단할까요?`,'친구 연결을 해제하고 새 친구 요청과 모임 초대를 제한해요. 기존 공동 정산 기록은 유지돼요. 계정의 차단 목록에서 해제할 수 있어요.',async()=>{
  try{if(await memberFriendAction('/block',{friendId:person.friendshipId}))setToast('사용자를 차단했어요.');}
  catch(failure){setToast(failure.message||'차단 상태를 확인하지 못했어요. 새로고침해 주세요.','error');}
 });

 async function remove(kind,id,confirmation) {
   if(saveLock.current)return;
   if(kind==='friend'&&(!deletingFriend||deletingFriend.id!==id||confirmation!==friendDeletionPhrase(deletingFriend.name)))return;
   saveLock.current=true;
   setSaving(id);
   setSaveError(null);
   const group=kind==='group';
   try {
     await commitAccount(latest=>group
       ? {...latest,groups:latest.groups.filter(item=>item.id!==id)}
       : removeSavedFriend(latest,id));
     setToast(group?'친구 그룹을 삭제했어요.':'저장한 친구를 삭제했어요.');
     return true;
   } catch(failure) {
     setToast(failure.status===409?'최신 기록을 다시 불러온 뒤 삭제해 주세요.':'삭제하지 못했어요. 다시 시도해 주세요.','error');
     setSaveError({kind,removeId:id,conflict:failure.status===409});
     return false;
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
     Keyboard.dismiss();setEditor(null);
     setToast(group?'친구 그룹을 저장했어요.':`${name}님을 친구로 저장했어요.`);
   } catch(failure) {
     setSaveError({kind,conflict:failure.status===409});
     setToast(failure.status===409?'최신 기록을 다시 불러온 뒤 저장해 주세요.':'저장하지 못했어요. 다시 시도해 주세요.','error');
   }
   finally { saveLock.current=false; setSaving(''); }
 }

 const retry=()=>saveError.conflict
   ? confirm('최신 내역을 불러올까요?','최신 서버 기록을 불러온 뒤 입력한 이름과 친구 선택을 확인하고 다시 저장해 주세요.',async()=>{await loadData();})
   : saveError.removeId?(saveError.kind==='friend'?removeFriend(availableFriends.find(friend=>friend.id===saveError.removeId)):remove(saveError.kind,saveError.removeId)):save(saveError.kind);
 return <><FriendsList db={db} friends={visibleFriends} allFriends={availableFriends} hiddenFriends={hiddenFriends} friendBusy={friendBusy} friendName={friendName} setFriendName={setFriendName} groupName={groupName} setGroupName={setGroupName} groupPeople={people} toggleGroupPerson={id=>setGroupPeople(current=>toggle(current,id))}
 editor={editor} onOpenEditor={openEditor} onCloseEditor={closeEditor}
 friendNameError={submitted.friend&&!friendName.trim()?'친구 이름을 입력해 주세요.':''}
 groupNameError={submitted.group&&!groupName.trim()?'친구 그룹 이름을 입력해 주세요.':''}
 groupPeopleError={submitted.group&&!people.length?'친구를 한 명 이상 선택해 주세요.':''}
 saving={saving} saveError={saveError} onRetry={retry}
 onOpenFriend={id=>router.push({pathname:'/friend/[id]',params:{id}})}
 onAddFriend={()=>save('friend')}
 onOpenFriendActions={openFriendActions} onShowHidden={()=>setManagement({kind:'hidden'})}
 onRestoreFromEditor={restoreFromEditor} visibilityError={visibilityFailure?.message} onRetryVisibility={retryVisibility}
 onAddGroup={()=>save('group')}
 onDeleteGroup={g=>confirm('친구 그룹 삭제','저장된 친구 그룹을 삭제합니다.',()=>remove('group',g.id))}
 />{management&&<FriendManagementSheet view={management} friends={availableFriends} hiddenFriends={hiddenFriends} saving={saving} friendBusy={friendBusy}
  error={visibilityFailure?.message} onRetry={retryVisibility} onClose={closeManagement} onOpenActions={openFriendActions} onToggleHidden={toggleHidden}
  onDelete={removeFriend} onBlock={person=>{setManagement(null);blockFriend(person);}}/>}
 {deletingFriend&&<FriendDeleteSheet key={deletingFriend.id} friend={deletingFriend} busy={!!saving||friendBusy}
  error={deleteError||(saveError?.removeId===deletingFriend.id?(saveError.conflict?'다른 기기에서 친구 목록이 바뀌었어요. 최신 목록을 불러온 뒤 다시 삭제해 주세요.':'삭제하지 못했어요. 입력한 문구를 유지했어요. 다시 시도해 주세요.'):'')}
  conflict={!!saveError?.conflict} onClose={closeDelete} onConfirm={confirmFriendDeletion}
  onReload={async()=>{await loadData();setSaveError(null);setDeletingFriend(null);}}/>}</>;
}
