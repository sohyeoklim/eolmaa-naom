const test=require('node:test');
const assert=require('node:assert/strict');
const {removeSavedFriend}=require('../src/features/friend/utils/friend-removal');
const {friendMemberships,friendBalance}=require('../src/features/friend/utils/member-friends');

test('직접 등록 친구를 삭제해도 기존 모임의 멤버·부담·입금·확정 기록을 보존한다',()=>{
  const friend={id:'old-friend',name:'김민수'};
  const event={id:'dinner',people:[{id:'me',name:'나'},friend],expenses:[{id:'meal',payer:'me',amount:10000,items:[{mode:'equal',amount:10000,people:['me',friend.id]}]}],payments:[],closed:true,revisions:[{id:'snapshot'}]};
  const data={friends:[friend,{id:'other',name:'김민수'}],groups:[{id:'group',people:[friend.id,'other']}],events:[event,{...event,id:'completed',settlementFinalized:true}]};
  const before=JSON.stringify(data),balance=friendBalance(friendMemberships(data.events,friend));
  const next=removeSavedFriend(data,friend.id);
  assert.deepEqual(next.friends,[data.friends[1]]);
  assert.deepEqual(next.groups[0].people,['other']);
  assert.equal(next.events,data.events);
  assert.deepEqual(friendBalance(friendMemberships(next.events,friend)),balance);
  assert.equal(JSON.stringify(data),before);
  const newlyRegistered={id:'new-friend',name:friend.name};
  assert.deepEqual(friendMemberships(next.events,newlyRegistered),[]);
});
