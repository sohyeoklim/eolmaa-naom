const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');

// Exercise the real screen callbacks without a browser or native renderer.
function component(path,imports) {
  const slots=[];
  let cursor=0;
  const react={
    createElement:(type,props,...children)=>({type,props:{...props,children}}),
    Fragment:'Fragment',
    useState(initial){const index=cursor++;if(!(index in slots))slots[index]=initial;return [slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];},
    useRef(initial){const index=cursor++;if(!(index in slots))slots[index]={current:initial};return slots[index];},
    useCallback:callback=>callback,
  };
  const source=ts.transpileModule(fs.readFileSync(require.resolve(path),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true},fileName:path}).outputText;
  const exports={};
  vm.runInNewContext(source,{exports,require(name){if(name==='react')return react;if(name in imports)return imports[name];throw Error(`Unexpected import: ${name}`);}});
  return props=>{cursor=0;return exports.default(props);};
}
function find(tree,type) {
  if(!tree||typeof tree!=='object')return null;
  if(tree.type===type)return tree.props;
  for(const child of tree.props?.children?.flat(Infinity)||[]){const result=find(child,type);if(result)return result;}
  return null;
}
const removal=require('../src/features/friend/utils/friend-removal');
const visibility=require('../src/features/friend/utils/friend-visibility');
const friend={id:'saved-minsu',name:'김민수'};
const phrase='김민수 님을 친구 목록에서 삭제하겠습니다';

test('삭제 확인 문구가 정확히 일치할 때만 삭제 버튼과 콜백을 허용한다',()=>{
  const calls=[];
  const render=component('../src/features/friend/components/FriendDeleteSheet.tsx',{
    'react-native':{ScrollView:'ScrollView',Text:'Text',TextInput:'TextInput'},
    '../../../shared/components/ui/Sheet':'Sheet','../../../shared/components/ui/Button':'Button',
    '../../../shared/components/feedback':{Banner:'Banner'},'../../../shared/components/workspace-ui':{s:{}},
    '../utils/friend-removal':removal,
  });
  const props={friend,busy:false,conflict:false,onConfirm:text=>calls.push(text)};
  for(const text of ['', '김민수', '이영희 님을 친구 목록에서 삭제하겠습니다', `${phrase} `]){
    find(render(props),'TextInput').onChangeText(text);
    const button=find(render(props),'Button');
    assert.equal(button.disabled,true);button.onPress();assert.equal(calls.length,0);
  }
  find(render(props),'TextInput').onChangeText(phrase);
  assert.equal(find(render(props),'Button').disabled,false);
  for(const patch of [{busy:true},{conflict:true}]){
    const button=find(render({...props,...patch}),'Button');assert.equal(button.disabled,true);button.onPress();
  }
  assert.equal(calls.length,0);
  find(render(props),'Button').onPress();assert.deepEqual(calls,[phrase]);
});

test('화면의 실제 삭제 요청도 문구를 검사하고 실패 후 재시도·모달 닫기에서 확인을 우회하지 않는다',async()=>{
  let writes=0,fail=true;
  const original={friends:[friend],groups:[{id:'group',people:[friend.id]}],events:[{id:'past',people:[friend],expenses:[{amount:12345}],payments:[]}]};
  const account={db:original,availableFriends:[friend],friendBusy:false,refreshMemberFriends:async()=>true,setToast(){},
    async commitAccount(change){writes++;if(fail)throw Error('offline');account.db=change(account.db);},
  };
  const render=component('../src/pages/friend/FriendsScreen.js',{
    'expo-router':{useRouter:()=>({push(){}}),useFocusEffect(){}},'react-native':{Keyboard:{dismiss(){}}},
    '../../features/account/hooks/AccountProvider':{useAccount:()=>account,useAccountRefreshBlock(){}},
    '../../shared/utils/workspace':{uid:()=>'',confirm:()=>assert.fail('Unexpected simple confirmation')},
    '../../features/friend/components/FriendsList':'FriendsList','../../features/friend/components/FriendDeleteSheet':'FriendDeleteSheet','../../features/friend/components/FriendManagementSheet':'FriendManagementSheet',
    '../../features/friend/utils/friend-removal':removal,
    '../../features/friend/utils/friend-visibility':visibility,
  });
  const openDelete=()=>{find(render(),'FriendsList').onOpenFriendActions(friend);find(render(),'FriendManagementSheet').onDelete(friend);};
  assert.equal(find(render(),'FriendsList').onDeleteFriend,undefined);
  openDelete();
  await find(render(),'FriendDeleteSheet').onConfirm('김민수');assert.equal(writes,0);
  await find(render(),'FriendDeleteSheet').onConfirm(phrase);assert.equal(writes,1);assert.equal(account.db,original);
  find(render(),'FriendsList').onRetry();assert.equal(writes,1);
  find(render(),'FriendDeleteSheet').onClose();assert.equal(find(render(),'FriendDeleteSheet'),null);
  openDelete();
  fail=false;await find(render(),'FriendDeleteSheet').onConfirm(phrase);
  assert.equal(writes,2);assert.equal(find(render(),'FriendDeleteSheet'),null);
  assert.equal(account.db.friends.length,0);assert.equal(account.db.events,original.events);
});

function screen(account) {
  return component('../src/pages/friend/FriendsScreen.js',{
    'expo-router':{useRouter:()=>({push(){}}),useFocusEffect(){}},'react-native':{Keyboard:{dismiss(){}}},
    '../../features/account/hooks/AccountProvider':{useAccount:()=>account,useAccountRefreshBlock(){}},
    '../../shared/utils/workspace':{uid:()=>assert.fail('Restore must reuse the existing ID'),confirm:()=>assert.fail('Hiding must not remove friendship')},
    '../../features/friend/components/FriendsList':'FriendsList','../../features/friend/components/FriendDeleteSheet':'FriendDeleteSheet','../../features/friend/components/FriendManagementSheet':'FriendManagementSheet',
    '../../features/friend/utils/friend-removal':removal,'../../features/friend/utils/friend-visibility':visibility,
  });
}

test('숨기기 실패는 친구 목록을 유지하고 재시도 성공 뒤 숨긴 친구 관리에서 같은 ID로 복원한다',async()=>{
  let fail=true;
  const account={db:{friends:[friend],groups:[{id:'group',people:[friend.id]}],events:[{id:'past',people:[friend]}]},availableFriends:[friend],friendBusy:false,refreshMemberFriends:async()=>true,setToast(){},
    async commitAccount(change){if(fail)throw Error('offline');account.db=change(account.db);},
  };
  const events=account.db.events,groups=account.db.groups;
  const render=screen(account);
  assert.equal(find(render(),'FriendsList').onToggleHidden,undefined);
  find(render(),'FriendsList').onOpenFriendActions(friend);
  assert.equal(await find(render(),'FriendManagementSheet').onToggleHidden(friend,true),false);
  assert.equal(find(render(),'FriendsList').friends.length,1);
  fail=false;await find(render(),'FriendsList').onRetryVisibility();
  assert.equal(find(render(),'FriendsList').friends.length,0);
  assert.equal(find(render(),'FriendsList').hiddenFriends[0].id,friend.id);
  find(render(),'FriendsList').onShowHidden();
  assert.equal(find(render(),'FriendManagementSheet').view.kind,'hidden');
  find(render(),'FriendManagementSheet').onOpenActions(friend,true);
  find(render(),'FriendManagementSheet').onClose();
  assert.equal(find(render(),'FriendManagementSheet').view.kind,'hidden');
  await find(render(),'FriendManagementSheet').onToggleHidden(friend,false);
  assert.equal(find(render(),'FriendsList').friends[0].id,friend.id);
  assert.equal(account.db.friends[0],friend);assert.equal(account.db.events,events);assert.equal(account.db.groups,groups);
});

test('숨긴 친구와 같은 이름을 등록하려 할 때 복원하면 새 친구를 만들지 않는다',async()=>{
  const account={db:{friends:[friend],groups:[],events:[],hiddenFriendIds:[friend.id]},availableFriends:[friend],friendBusy:false,refreshMemberFriends:async()=>true,setToast(){},
    async commitAccount(change){account.db=change(account.db);},
  };
  const render=screen(account);
  find(render(),'FriendsList').onOpenEditor('friend');
  find(render(),'FriendsList').setFriendName(friend.name);
  await find(render(),'FriendsList').onRestoreFromEditor(friend);
  assert.equal(find(render(),'FriendsList').editor,null);
  assert.equal(find(render(),'FriendsList').friendName,'');
  assert.equal(account.db.friends.length,1);
  assert.equal(account.db.friends[0].id,friend.id);
});

test('회원 친구 숨기기·복원은 친구 연결 해제 API를 호출하지 않는다',async()=>{
  const member={id:'member:friendship',friendshipId:'friendship',name:friend.name};
  const account={db:{friends:[],groups:[],events:[]},availableFriends:[member],friendBusy:false,refreshMemberFriends:async()=>true,setToast(){},
    async commitAccount(change){account.db=change(account.db);},memberFriendAction:()=>assert.fail('Unexpected friendship removal'),
  };
  const render=screen(account);
  find(render(),'FriendsList').onOpenFriendActions(member);
  await find(render(),'FriendManagementSheet').onToggleHidden(member,true);
  assert.equal(find(render(),'FriendsList').hiddenFriends.length,1);
  find(render(),'FriendsList').onShowHidden();
  await find(render(),'FriendManagementSheet').onToggleHidden(member,false);
  assert.equal(find(render(),'FriendsList').friends[0].friendshipId,'friendship');
});
