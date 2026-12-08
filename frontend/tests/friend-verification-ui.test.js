const test=require('node:test'),assert=require('node:assert/strict');
const {component,all}=require('./component-harness.cjs');
function screen(verified=true){
  const navigation=[],toasts=[],actions=[],auth={session:{user:{emailVerified:verified}}};
  const account={memberFriends:{incoming:[],outgoing:[],friends:[]},friendBusy:false,friendError:'',refreshMemberFriends:async()=>true,
    memberFriendAction:async(path,body)=>{actions.push({path,body});return {requestStatus:'sent'};},setToast:(...args)=>toasts.push(args)};
  const render=component(require.resolve('../src/features/friend/components/MemberFriendRequests.tsx'),{
    '@expo/vector-icons/Ionicons':'Icon',
    'react-native':{FlatList:'FlatList',Pressable:'Pressable',Text:'Text',TextInput:'TextInput',View:'View',Keyboard:{dismiss(){}},StyleSheet:{create:v=>v}},
    'expo-router':{useRouter:()=>({push:path=>navigation.push(path)})},'../../account/hooks/AccountProvider':{useAccount:()=>account},'../../user/hooks/AuthProvider':{useAuth:()=>auth},
    '../../../shared/components/workspace-ui':{s:{}},'../../../shared/components/ui':{Button:'Button',EmptyState:'Empty'},'../../../shared/components/ui/Sheet':'Sheet',
    '../../../shared/components/feedback':{Banner:'Banner',Loading:'Loading'},'../../../shared/theme/tokens':{colors:{},layout:{},radius:{},spacing:{},textStyles:{}},
    '../../../shared/utils/workspace':{confirm:(_title,_body,action)=>action()},'../utils/member-friends':require('../src/features/friend/utils/member-friends'),
  });
  return {render,auth,account,navigation,toasts,actions,header(){return all(render(),'FlatList')[0].ListHeaderComponent;},row(){return all(render(),'FlatList')[0].renderItem({item:{id:'request',name:'친구'}});}};
}

test('미인증 사용자는 친구 요청 진입과 전송·수락 시 안내 후 이메일 인증 화면으로 이동한다',async()=>{
  const h=screen(false);all(h.render(),'Pressable')[0].onPress();assert.equal(h.navigation[0],'/account/security');assert.match(h.toasts[0][0],/이메일 인증/);
  await all(h.header(),'Button')[0].onPress();assert.equal(h.actions.length,0);
  all(h.render(),'Pressable').find(button=>button.accessibilityRole==='tab'&&button.accessibilityLabel.startsWith('받은 요청')).onPress();
  await all(h.row(),'Button')[0].onPress();assert.equal(h.actions.length,0);assert.equal(h.navigation.length,3);
  await all(h.row(),'Button')[1].onPress();assert.equal(h.actions[0].path,'/requests/request/decline');
});

test('인증 완료 후 정상 전송하고 서버가 인증 필요를 반환하면 모달을 닫고 인증 화면으로 안내한다',async()=>{
  const h=screen();all(h.render(),'Pressable')[0].onPress();assert.equal(all(h.render(),'Sheet')[0].visible,true);
  all(h.header(),'TextInput')[0].onChangeText('friend@example.com');await all(h.header(),'Button')[0].onPress();
  assert.equal(h.actions[0].body.email,'friend@example.com');assert.equal(all(h.header(),'TextInput')[0].value,'');assert.equal(h.navigation.length,0);
  h.account.memberFriendAction=async()=>{throw Object.assign(Error('이메일 인증 필요'),{code:'EMAIL_VERIFICATION_REQUIRED',status:403});};
  all(h.header(),'TextInput')[0].onChangeText('friend@example.com');await all(h.header(),'Button')[0].onPress();
  assert.equal(h.navigation[0],'/account/security');assert.equal(all(h.render(),'Sheet')[0].visible,false);
});

test('상대방의 미인증 오류는 본인의 인증 화면으로 잘못 이동시키지 않는다',async()=>{
  const h=screen();h.account.memberFriendAction=async()=>{throw Error('상대방이 이메일 인증을 완료한 뒤 요청할 수 있어요.');};
  all(h.header(),'TextInput')[0].onChangeText('friend@example.com');await all(h.header(),'Button')[0].onPress();
  assert.equal(h.navigation.length,0);assert.match(h.toasts.at(-1)[0],/상대방이 이메일 인증/);assert.equal(all(h.header(),'TextInput')[0].value,'friend@example.com');
});
