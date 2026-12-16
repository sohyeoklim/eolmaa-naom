const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const {all}=require('./component-harness.cjs');

function screen(finishImpl=async()=>{}){
 const slots=[],effects=[],routes=[],confirmations=[];let cursor=0,blocked=false,writes=0;
 const event={id:'group',name:'식사',closed:false,people:[],expenses:[],payments:[]};
 const react={Fragment:'Fragment',createElement:(type,props,...children)=>({type,props:{...props,children}}),
  useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],value=>{slots[i]=value;}];},
  useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});},
  useCallback:fn=>fn,useEffect:fn=>effects.push(fn)};
 const imports={
  'react':react,'react-native':{Text:'Text',View:'View'},
  '../../shared/components/ui/Sheet':'Sheet','../../shared/components/ui/Button':'Button',
  '../../shared/components/feedback':{Loading:'Loading'},'../../shared/theme/tokens':{textStyles:{}},
  'expo-router':{Stack:{Screen:'StackScreen'},useFocusEffect:()=>{},usePreventRemove:()=>{},useLocalSearchParams:()=>({id:event.id}),
   useRouter:()=>({replace:route=>routes.push(route),dismissTo:route=>routes.push(route)})},
  '../../features/group/components/GroupDetail':'GroupDetail','../../features/group/components/GroupMembers':'GroupMembers',
  '../../features/account/hooks/AccountProvider':{useAccountRefreshBlock:()=>{},useAccount:()=>({db:{events:[event]},
   finishEvent:async()=>{writes++;await finishImpl();event.closed=true;},setToast:()=>{}})},
  '../../features/account/components/Screen':{Missing:'Missing'},
  '../../shared/utils/workspace':{confirm:(title,body,action)=>{const pending=action();confirmations.push({title,body,pending});return pending;}},
  '../../features/group/hooks/useSharedGroupUpdates':{useSharedGroupUpdates:()=>({event,blocked,canUseCurrent:()=>!blocked})},
  '../../features/group/components/SharedGroupUpdateNotice':'SharedGroupUpdateNotice',
  '../../features/group/utils/rounds':{},
 };
 const file=path.join(__dirname,'../src/pages/group/GroupScreen.js'),exports={};
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInNewContext(code,{exports,require:name=>{if(name in imports)return imports[name];throw Error('Unexpected import: '+name);}});
 return {event,routes,confirmations,writes:()=>writes,setBlocked:value=>{blocked=value;},render(){
  cursor=0;effects.length=0;const tree=exports.default();effects.forEach(effect=>effect());
  return all(tree,'GroupDetail')[0];
 }};
}

test('starting settlement waits for a successful save, prevents duplicate starts and goes directly to the statement',async()=>{
 let release;const pending=new Promise(resolve=>{release=resolve;}),view=screen(()=>pending);
 const props=view.render();props.onFinish();const first=view.confirmations[0].pending;
 await props.onFinish();view.render();
 assert.equal(view.writes(),1);assert.equal(view.routes.length,0);assert.equal(view.event.closed,false);
 assert.equal(view.confirmations[0].title,'정산을 시작할까요?');
 assert.match(view.confirmations[0].body,/지출과 멤버를 추가하거나 수정할 수 없어요/);
 release();await first;view.render();
 assert.equal(view.event.closed,true);assert.equal(view.routes.length,1);
 assert.equal(view.routes[0].pathname,'/settle/[id]');assert.equal(view.routes[0].params.id,view.event.id);
});

test('a failed start stays on the editable group and retry can open settlement',async()=>{
 let attempts=0;const view=screen(async()=>{if(++attempts===1)throw Error('offline');});
 view.render().onFinish();await view.confirmations[0].pending;const failed=view.render();
 assert.equal(view.routes.length,0);assert.equal(view.event.closed,false);assert.equal(failed.finishError,'offline');
 failed.onFinish();await view.confirmations.at(-1).pending;view.render();assert.equal(view.routes[0].pathname,'/settle/[id]');
});

test('changed or already closed groups cannot start settlement again',async()=>{
 const view=screen();let props=view.render();
 view.setBlocked(true);await props.onFinish();assert.equal(view.writes(),0);
 view.setBlocked(false);view.event.closed=true;props=view.render();await props.onFinish();
 assert.equal(view.writes(),0);assert.equal(view.confirmations.length,0);
});
