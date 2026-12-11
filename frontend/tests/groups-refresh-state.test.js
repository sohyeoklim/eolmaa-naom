const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const deferred=()=>{let resolve;const promise=new Promise(done=>{resolve=done;});return {promise,resolve};};

function screen(account) {
  const slots=[];let cursor=0,focus;
  const react={Fragment:'Fragment',createElement:(type,props,...children)=>({type,props:{...props,children}}),
    useRef:initial=>{const index=cursor++;return slots[index]??(slots[index]={current:initial});},
    useState:initial=>{const index=cursor++;if(!(index in slots))slots[index]=initial;return [slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];},
    useCallback:callback=>callback,
  };
  const imports={react,'react-native':{Text:'Text',View:'View'},'expo-router':{useRouter:()=>({push(){}}),useFocusEffect:callback=>{focus=callback;}},
    '../../features/user/hooks/AuthProvider':{useAuth:()=>({session:{user:{id:'user'}}})},
    '../../features/group/components/InvitationInbox':'InvitationInbox','../../features/group/components/GroupsList':'GroupsList',
    '../../features/group/components/CreateGroupSheet':'CreateGroupSheet','../../shared/components/ui':{Button:'Button'},'../../shared/components/ui/Sheet':'Sheet',
    '../../shared/theme/tokens':{textStyles:{}},'../../features/account/hooks/AccountProvider':{useAccount:()=>account,useAccountRefreshBlock(){}},'../../shared/components/feedback':{Banner:'Banner'},
  };
  const file=require.resolve('../src/pages/group/GroupsScreen.js'),exports={};
  const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  vm.runInNewContext(source,{exports,require:name=>{if(name in imports)return imports[name];throw Error('Unexpected import: '+name);}});
  return {render(){cursor=0;return exports.default();},focus(){focus();}};
}
function list(tree){return tree.props.children.find(child=>child.type==='GroupsList').props;}
function account() {
  return {db:{events:[{id:'existing'}]},ready:true,pendingSaves:0,sharingBusy:false,accountRefreshing:false,
    refreshSharing:async()=>true,refreshNotifications:async()=>true,refreshMemberFriends:async()=>true,refreshAccount:async()=>true,setToast(){}};
}

test('모임 탭 진입의 자동 조회는 기존 목록을 유지하며 당겨 새로고침 로딩을 켜지 않는다',async()=>{
  const state=account(),pending=deferred(),calls=[];
  state.refreshAccount=()=>{calls.push('account');state.accountRefreshing=true;return pending.promise;};
  state.refreshSharing=async()=>{calls.push('sharing');return true;};state.refreshNotifications=async()=>{calls.push('notifications');return true;};
  const h=screen(state);h.render();h.focus();
  assert.deepEqual(calls,['sharing','notifications','account']);
  const props=list(h.render());assert.equal(state.accountRefreshing,true);assert.equal(props.refreshing,false);assert.equal(props.events,state.db.events);
  pending.resolve(true);await pending.promise;state.accountRefreshing=false;assert.equal(list(h.render()).refreshing,false);
});

test('사용자가 당긴 경우에만 로딩을 표시하고 중복 요청을 막으며 모든 조회 완료 후 종료한다',async()=>{
  const state=account(),requests=Array.from({length:4},deferred),calls=[],toasts=[];
  state.refreshAccount=options=>{assert.equal(options.manual,true);calls.push('account');return requests[0].promise;};
  state.refreshSharing=()=>{calls.push('sharing');return requests[1].promise;};
  state.refreshNotifications=()=>{calls.push('notifications');return requests[2].promise;};
  state.refreshMemberFriends=()=>{calls.push('friends');return requests[3].promise;};state.setToast=(...args)=>toasts.push(args);
  const h=screen(state),refresh=list(h.render()).onRefresh;
  const running=refresh();await refresh();assert.equal(calls.length,4);assert.equal(list(h.render()).refreshing,true);
  for(const request of requests.slice(0,3))request.resolve(true);await Promise.resolve();assert.equal(list(h.render()).refreshing,true);
  requests[3].resolve(false);await running;assert.equal(list(h.render()).refreshing,false);assert.equal(toasts[0][1],'error');
});
