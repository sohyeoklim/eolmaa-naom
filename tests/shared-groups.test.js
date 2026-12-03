const test=require('node:test');
const assert=require('node:assert/strict');
const {canEditGroup,ownedData,accountView,emptySharing}=require('../src/features/group/utils/shared-groups');
const {createAccountStore}=require('../src/features/account/utils/account-store');
const own={id:'mine',name:'내 모임',people:[],expenses:[]};
const member={id:'untrusted-client-id',name:'공유 모임',people:[],expenses:[],sharing:{id:'server-group',memberId:'me',role:'owner'}};

test('수락한 공유 모임은 강제로 조회 전용으로 합치고 총무 권한은 서버 메타데이터로 붙인다',()=>{
  const raw={friends:[],groups:[],events:[own]};
  const result=accountView(raw,{owned:[{id:'group',eventId:'mine',role:'owner',memberId:'owner'}],joined:[member],invitations:[]});
  assert.equal(canEditGroup(result.events[0]),true);assert.equal(result.events[0].sharing.role,'owner');
  assert.equal(result.events[1].id,'shared:server-group');assert.equal(result.events[1].sharing.role,'member');
  assert.equal(canEditGroup(result.events[1]),false);assert.equal(result.events[1].readOnly,true);
  assert.deepEqual(raw.events,[own]);assert.equal(own.sharing,undefined);
});
test('공유 조회 기록은 내 계정 자동 저장 원본에 섞이지 않는다',()=>{
  const raw={friends:[{id:'friend'}],groups:[],events:[own]};
  const view=accountView(raw,{...emptySharing(),owned:[{eventId:'mine',id:'group',role:'owner'}],joined:[member]});
  const saved=ownedData(view);assert.deepEqual(saved,raw);assert.equal(view.events.length,2);
  assert.equal(canEditGroup({id:'shared:server-group',readOnly:false,sharing:{role:'owner'}}),false);
  assert.equal(canEditGroup({id:'forged',sharing:{role:'member'}}),false);
});
test('권한 갱신에서 사라진 모임은 다음 화면에서도 제거되고 다른 계정 원본은 유지한다',()=>{
  const raw={friends:[],groups:[],events:[own]};
  assert.equal(accountView(raw,{...emptySharing(),joined:[member]}).events.length,2);
  assert.deepEqual(accountView(raw,emptySharing()),raw);
});
test('개인 저장소의 후속 저장에도 공유 원본을 포함하거나 덮어쓰지 않는다',async()=>{
  const raw={friends:[],groups:[],events:[own]},writes=[];
  const store=createAccountStore({request:async body=>body?(writes.push(body.data),{revision:1}):{revision:0,data:raw},onData:()=>{},onSaving:()=>{},onError:()=>{}});
  await store.load();const view=accountView(raw,{...emptySharing(),joined:[member]});
  store.update(ownedData({...view,friends:[{id:'new'}]}));await store.flush();
  assert.deepEqual(writes[0].events,[own]);assert.equal(writes[0].friends[0].id,'new');store.dispose();
});
