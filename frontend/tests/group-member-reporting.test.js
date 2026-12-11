const test=require('node:test'),assert=require('node:assert/strict');
const {component,all,text}=require('./component-harness.cjs');

function members(event,{openMembers=true}={}) {
  const routes=[],reports=[];
  const render=component(require.resolve('../src/features/group/components/GroupMembers.tsx'),{
    'expo-router':{useRouter:()=>({push:route=>routes.push(route)})},
    'react-native':{FlatList:'FlatList',Pressable:'Pressable',Text:'Text',TextInput:'TextInput',View:'View',StyleSheet:{create:styles=>styles}},
    '@expo/vector-icons/Ionicons':'Icon','../../user/hooks/AuthProvider':{useAuth:()=>({session:{user:{id:'viewer'}}})},
    '../../../shared/components/ui/Sheet':'Sheet','../../../shared/components/ui/Button':'Button','./MemberControls':{s:{}},
    '../../account/hooks/AccountProvider':{useAccount:()=>({sharingBusy:false,setToast(){}}),useAccountRefreshBlock(){}},
    './ClosedGroupJoinLink':'ClosedGroupJoinLink','./GroupMemberInvite':'GroupMemberInvite',
    '../../../shared/theme/tokens':{colors:{},layout:{},radius:{},spacing:{},textStyles:{}},
    '../../../shared/components/feedback':{Banner:'Banner'},'../hooks/useDisconnectRequests':{useDisconnectRequests:()=>({data:{requests:[]}})},
    '../utils/shared-groups':require('../src/features/group/utils/shared-groups'),
  });
  const tree=()=>render({event,onReport:()=>reports.push(event.sharing.id)});
  all(tree(),'Pressable')[0].onPress();
  if(openMembers)all(tree(),'Button').find(button=>text({props:button}).startsWith('멤버 관리')).onPress();
  const row=id=>all(tree(),'FlatList')[0].renderItem({item:event.people.find(person=>person.id===id)});
  return {routes,reports,tree,row,report:id=>all(row(id),'Button').find(button=>text({props:button}).includes('신고'))};
}

test('연결된 회원과 직접 등록 멤버가 섞인 모임에서는 연결된 타인에게만 신고·차단을 제공한다',()=>{
  const event={id:'event',people:[{id:'self:viewer',name:'나'},{id:'guest',name:'직접 등록 친구'},{id:'linked',name:'회원 친구'},{id:'invited',name:'초대 대기 친구'},{id:'member:former',name:'연결 해제 친구'}],
    sharing:{id:'shared',memberId:'self:viewer',members:[{memberId:'linked',userId:'other'}],invitations:[{memberId:'invited',status:'pending'}]}};
  const h=members(event);
  for(const id of ['self:viewer','guest','invited','member:former'])assert.equal(h.report(id),undefined,id);
  assert.match(text(h.row('guest')),/직접 등록 멤버/);
  h.report('linked').onPress();assert.equal(h.routes.length,1);
  assert.equal(h.routes[0].params.memberId,'linked');assert.equal(h.routes[0].params.groupId,'shared');assert.equal(h.routes[0].params.canBlock,'1');
  event.sharing.members=[];assert.equal(h.report('linked'),undefined);
});

test('모임원에게도 본인·직접 등록 멤버는 제외하고 총무와 연결된 다른 회원만 신고 대상으로 표시한다',()=>{
  const event={id:'shared:group',readOnly:true,people:[{id:'owner',name:'총무'},{id:'me',name:'나'},{id:'other',name:'다른 회원'},{id:'guest',name:'이름 친구'}],
    sharing:{id:'group',role:'member',memberId:'me',ownerMemberId:'owner',connectedMemberIds:['owner','me','other']}};
  const h=members(event);
  assert.ok(h.report('owner'));assert.ok(h.report('other'));assert.equal(h.report('me'),undefined);assert.equal(h.report('guest'),undefined);
});

test('회원 연결이 없는 개인 모임에는 멤버 신고 버튼이 없다',()=>{
  const h=members({id:'local',people:[{id:'self:viewer',name:'나'},{id:'guest',name:'친구'}]});
  assert.equal(h.report('self:viewer'),undefined);assert.equal(h.report('guest'),undefined);
});

test('모임 내용 신고는 공유 모임원의 관리 메뉴에서 실행하고 메뉴를 닫으며 총무·개인 모임에는 숨긴다',()=>{
  const event={id:'shared:group',readOnly:true,people:[{id:'owner',name:'총무'},{id:'me',name:'나'}],
    sharing:{id:'group',role:'member',memberId:'me',ownerMemberId:'owner'}};
  const h=members(event,{openMembers:false});
  const buttons=all(h.tree(),'Button');
  assert.equal(text({props:buttons.at(-1)}),'모임 내용 신고');
  buttons.at(-1).onPress();assert.deepEqual(h.reports,['group']);
  assert.equal(all(h.tree(),'Sheet')[0].visible,false);
  for(const owner of [{...event,id:'owned',readOnly:false,sharing:{id:'group',role:'owner'}},{id:'local',people:event.people}]){
    const menu=members(owner,{openMembers:false});
    assert.ok(!all(menu.tree(),'Button').some(button=>text({props:button})==='모임 내용 신고'));
  }
});
