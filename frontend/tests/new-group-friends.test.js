const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {all,component,text}=require('./component-harness.cjs');
const deferred=()=>{let resolve;const promise=new Promise(done=>{resolve=done;});return {promise,resolve};};

function screen({friends=[],ready=true,type='모임',refresh=async()=>true}={}) {
  const navigation=[],toasts=[],saves=[],slots=[];
  let cursor=0,effects=[],focusCallback,cleanup,focused=true;
  const account={db:{groups:[]},ready,visibleFriends:friends,refreshMemberFriends:refresh,
    setToast:(...args)=>toasts.push(args),saveEvent:async form=>{saves.push(form);return 'new-event';}};
  const router={replace:route=>navigation.push({method:'replace',route}),push:route=>navigation.push({method:'push',route})};
  const react={Fragment:'Fragment',createElement:(type,props,...children)=>({type,props:{...props,children}}),
    useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},
    useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});},useCallback:callback=>callback,useEffect:callback=>effects.push(callback)};
  const imports={react,'react-native':{View:'View'},'expo-router':{Stack:{Screen:'Screen'},useRouter:()=>router,useIsFocused:()=>focused,useLocalSearchParams:()=>({type}),useFocusEffect:callback=>{focusCallback=callback;}},
    '../../features/group/components/EventForm':'EventForm','../../features/user/hooks/AuthProvider':{useAuth:()=>({session:{user:{id:'me',nickname:'나'}}})},
    '../../features/account/hooks/AccountProvider':{useAccount:()=>account,useAccountRefreshBlock(){}},
    '../../shared/utils/workspace':{today:()=> '2026-12-09'},'../../shared/components/feedback':{Banner:'Banner',Loading:'Loading'},
    '../../shared/components/form-ui':{Action:'Action',styles:{}}};
  const file=require.resolve('../src/pages/group/NewGroupScreen.js'),exports={};
  const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  vm.runInNewContext(source,{exports,require:name=>{if(name in imports)return imports[name];throw Error('Unexpected import: '+name);}});
  return {account,navigation,toasts,saves,
    render(){cursor=0;effects=[];const tree=exports.default();effects.forEach(effect=>effect());return tree;},
    focus(){focused=true;cleanup?.();cleanup=focusCallback();},blur(){focused=false;cleanup?.();}};
}

test('모임·여행 생성은 친구 조회 완료 전 이동하지 않고 빈 목록 확인 후 친구 탭으로 한 번 이동한다',async()=>{
  for(const type of ['모임','여행']) {
    const request=deferred(),h=screen({type,refresh:()=>request.promise});
    assert.equal(all(h.render(),'EventForm').length,0);h.focus();h.render();assert.equal(h.navigation.length,0);
    request.resolve(true);await request.promise;h.render();h.render();
    assert.equal(h.navigation.length,1);assert.equal(h.navigation[0].route,'/(tabs)/friends');assert.equal(h.navigation[0].method,'replace');
    assert.match(h.toasts[0][0],/친구를 먼저 추가/);assert.equal(h.saves.length,0);
  }
});

test('회원 친구를 늦게 받으면 최신 목록으로 생성 폼을 열고 기존 모임 저장 흐름을 유지한다',async()=>{
  const request=deferred(),h=screen({refresh:()=>request.promise});h.render();h.focus();
  h.account.visibleFriends=[{id:'member:friend',name:'친구',friendshipId:'friend'}];
  request.resolve(true);await request.promise;
  const form=all(h.render(),'EventForm')[0];assert.equal(form.friends.length,1);assert.equal(h.navigation.length,0);
  form.setForm({...form.form,name:'저녁 모임',people:['member:friend']});
  const updated=all(h.render(),'EventForm')[0];updated.onManageFriends();assert.equal(h.navigation.at(-1).method,'push');
  await updated.onSave();assert.equal(h.saves.length,1);assert.equal(h.saves[0].name,'저녁 모임');
  assert.equal(h.navigation.at(-1).route.pathname,'/group/[id]');assert.equal(h.navigation.at(-1).route.params.id,'new-event');
});

test('친구 조회 실패는 빈 목록으로 취급하지 않으며 다시 조회한 뒤 이동한다',async()=>{
  const h=screen({refresh:async()=>false});h.render();h.focus();await Promise.resolve();
  const failed=h.render();assert.equal(h.navigation.length,0);assert.equal(all(failed,'EventForm').length,0);
  all(failed,'Banner')[0].onRetry();h.account.refreshMemberFriends=async()=>true;
  h.render();h.focus();await Promise.resolve();h.render();assert.equal(h.navigation[0].route,'/(tabs)/friends');
});

test('계정 로딩과 화면 이탈 중에는 잘못 이동하지 않고 숨긴 친구만 있으면 친구 탭으로 안내한다',async()=>{
  const h=screen({ready:false});h.account.db.friends=[{id:'hidden',name:'숨긴 친구'}];
  h.render();h.focus();await Promise.resolve();h.render();assert.equal(h.navigation.length,0);
  h.blur();h.account.ready=true;h.render();assert.equal(h.navigation.length,0);
  h.focus();await Promise.resolve();h.render();assert.equal(h.navigation[0].route,'/(tabs)/friends');
  const pending=deferred(),left=screen({refresh:()=>pending.promise});left.render();left.focus();left.blur();
  pending.resolve(true);await pending.promise;left.render();assert.equal(left.navigation.length,0);
});

test('모임 멤버는 저장한 친구에서 선택하고 친구 추가는 친구 탭으로 연결한다',()=>{
  const notices=[],friends=[{id:'a',name:'민수'}],user={id:'me',nickname:'총무'};
  let form={type:'모임',name:'저녁',people:[],customPeople:[],memberOrder:[]},saved=0,managed=0;
  const render=component(require.resolve('../src/features/group/components/EventForm.js'),{
    'react-native':{Text:'Text',TouchableOpacity:'TouchableOpacity',View:'View'},
    '../../../shared/components/feedback':{InlineError:'InlineError'},'./TravelSettingsFields':'TravelSettingsFields',
    '../../../shared/components/form-ui':{Action:'Action',Input:'Input',People:'People',styles:{}},
    '../../../shared/components/CalendarField':{CalendarField:'CalendarField'},'../../../shared/components/ui/ToastProvider':{useToast:()=>message=>notices.push(message)},
    '../utils/event-draft':require('../src/features/group/utils/event-draft'),'../utils/travel-settings':require('../src/features/group/utils/travel-settings')});
  const tree=()=>render({form,setForm:value=>{form=typeof value==='function'?value(form):value;},friends,groups:[],currentUser:user,onSave:()=>saved++,onManageFriends:()=>managed++});
  assert.equal(all(tree(),'Input').filter(input=>input.label==='이름').length,0);
  all(tree(),'Action').find(action=>text({props:action}).includes('친구 탭')).onPress();assert.equal(managed,1);
  all(tree(),'Action').at(-1).onPress();assert.equal(saved,0);assert.match(notices.at(-1),/친구를 한 명 이상/);
  all(tree(),'People')[0].onPress('a');all(tree(),'Action').at(-1).onPress();assert.equal(saved,1);assert.deepEqual(form.people,['a']);
});
