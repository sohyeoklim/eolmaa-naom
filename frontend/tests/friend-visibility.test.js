const test=require('node:test');
const assert=require('node:assert/strict');
const {partitionFriends,setFriendHidden}=require('../src/features/friend/utils/friend-visibility');
const {selectableFriends,friendMemberships,friendBalance}=require('../src/features/friend/utils/member-friends');
const {eventPeople,addEventFriends}=require('../src/features/group/utils/event-draft');
const {createAccountStore}=require('../src/features/account/utils/account-store');
const {removeSavedFriend}=require('../src/features/friend/utils/friend-removal');

test('같은 이름의 친구를 ID로 숨기고 친구 그룹·이전 모임·정산 금액을 유지한 채 복원한다',()=>{
  const saved=[{id:'minsu',name:'민수'},{id:'other-minsu',name:'민수'}];
  const friends=selectableFriends(saved,[{id:'link',userId:'user',name:'민수'}]);
  const event={id:'old',closed:true,people:[{id:'self:me'},saved[0]],expenses:[{id:'meal',payer:'self:me',amount:10000,items:[{mode:'equal',amount:10000,people:['self:me','minsu']}]}],payments:[]};
  const data={friends:saved,groups:[{id:'group',people:friends.map(friend=>friend.id)}],events:[event]};
  const before=JSON.stringify(data),balance=friendBalance(friendMemberships(data.events,saved[0]));
  const hidden=setFriendHidden(data,'minsu',true);
  assert.deepEqual(partitionFriends(friends,hidden.hiddenFriendIds).visible.map(friend=>friend.id),['other-minsu','member:link']);
  assert.equal(hidden.friends,data.friends);assert.equal(hidden.groups,data.groups);assert.equal(hidden.events,data.events);
  assert.deepEqual(friendBalance(friendMemberships(hidden.events,saved[0])),balance);
  const form=addEventFriends({people:[]},data.groups[0].people);
  assert.deepEqual(eventPeople(form,partitionFriends(friends,hidden.hiddenFriendIds).visible,{id:'me'}).map(person=>person.id),['self:me','other-minsu','member:link']);
  const restored=setFriendHidden(hidden,'minsu',false);
  assert.deepEqual(eventPeople(form,partitionFriends(friends,restored.hiddenFriendIds).visible,{id:'me'}).map(person=>person.id),['self:me','minsu','other-minsu','member:link']);
  assert.equal(JSON.stringify(data),before);
  assert.deepEqual(partitionFriends(friends).visible,friends);
});

test('숨긴 회원 친구를 복원해도 회원 연결 ID를 그대로 사용하고 직접 삭제할 때만 숨김 표시를 정리한다',()=>{
  const friends=selectableFriends([{id:'saved',name:'민수'}],[{id:'link',userId:'user',name:'민수'}]);
  const data=setFriendHidden(setFriendHidden({friends:[friends[0]],groups:[],events:[]},'saved',true),'member:link',true);
  const restored=setFriendHidden(data,'member:link',false);
  assert.equal(partitionFriends(friends,restored.hiddenFriendIds).visible[0].friendshipId,'link');
  assert.deepEqual(removeSavedFriend(data,'saved').hiddenFriendIds,['member:link']);
  assert.deepEqual(setFriendHidden(data,'saved',true).hiddenFriendIds,data.hiddenFriendIds);
});

test('숨김 설정은 서버 저장 성공 후에만 반영하고 새 세션에서도 복원하며 다른 계정과 섞지 않는다',async()=>{
  const original={friends:[{id:'friend',name:'친구'}],groups:[{id:'group',people:['friend']}],events:[]};
  let stored=original,revision=0,visible,fail=false;
  const request=async body=>{if(!body)return {revision,data:stored};if(fail)throw Error('offline');assert.equal(body.expectedRevision,revision);stored=JSON.parse(JSON.stringify(body.data));return {revision:++revision};};
  const create=()=>createAccountStore({request,onData:data=>{visible=data;},onError(){},onSaving(){}});
  const first=create();await first.load();fail=true;
  await assert.rejects(first.commit(data=>setFriendHidden(data,'friend',true)),/offline/);
  assert.equal(visible.hiddenFriendIds,undefined);fail=false;
  await first.commit(data=>setFriendHidden(data,'friend',true));first.dispose();
  const second=create();await second.load();assert.deepEqual(visible.hiddenFriendIds,['friend']);
  await second.commit(data=>setFriendHidden(data,'friend',false));assert.deepEqual(stored.hiddenFriendIds,[]);assert.deepEqual(stored.friends,original.friends);assert.deepEqual(stored.groups,original.groups);second.dispose();
  const other=createAccountStore({request:async()=>({revision:0,data:original}),onData:data=>{visible=data;},onError(){},onSaving(){}});
  await other.load();assert.equal(visible.hiddenFriendIds,undefined);other.dispose();
});
