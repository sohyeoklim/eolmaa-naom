const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const {createRequire}=require('node:module');
const {goalAmount,goalProgress}=require('../src/features/ledger/utils/ledger-goal');
const {ledgerNotificationTarget}=require('../src/features/notification/utils/ledger-notification');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};

function harness(relative,imports={}) {
  const slots=[];let cursor=0,effects=[],focused=false,focusCallback,focusCleanup;
  const same=(a,b)=>a&&b&&a.length===b.length&&a.every((value,index)=>Object.is(value,b[index]));
  const slot=initial=>{const index=cursor++;if(!(index in slots))slots[index]=initial();return index;};
  const memo=(fn,deps)=>{const value=slots[slot(()=>({}))];if(!same(value.deps,deps)){value.deps=deps;value.value=fn();}return value.value;};
  const react={Fragment:'Fragment',createElement:(type,props,...children)=>({type,props:{...props,children}}),useMemo:memo,useCallback:(fn,deps)=>memo(()=>fn,deps),
    useRef:value=>slots[slot(()=>({current:value}))],useState:initial=>{const index=slot(()=>typeof initial==='function'?initial():initial);return [slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];},
    useEffect:(fn,deps)=>{const value=slots[slot(()=>({}))];if(!same(value.deps,deps)){value.deps=deps;effects.push(fn);}},
  };
  const router={useFocusEffect:callback=>{if(callback!==focusCallback)effects.push(()=>{focusCleanup?.();focusCallback=callback;focusCleanup=focused?callback():undefined;});}};
  const file=path.resolve(__dirname,relative),exports={};
  const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true},fileName:file}).outputText;
  vm.runInNewContext(source,{exports,Error,require:name=>name in imports?imports[name]:name==='react'?react:name==='expo-router'?router:createRequire(file)(name)});
  return {render(...args){cursor=0;effects=[];const tree=(exports.default||exports.useLedgerGoal)(...args);effects.forEach(fn=>fn());return tree;},focus(){focused=true;focusCleanup=focusCallback?.();},blur(){focused=false;focusCleanup?.();focusCleanup=undefined;}};
}
function nodes(tree){return Array.isArray(tree)?tree.flatMap(nodes):tree&&typeof tree==='object'&&tree.props?[tree,...nodes(tree.props.children)]:[];}

test('소비 목표 금액과 사용률은 정수 경계·초과·미설정·큰 금액을 정확하게 표시한다',()=>{
  for(const value of ['','0','-1','1.5','9007199254740992'])assert.equal(goalAmount(value),null);
  assert.equal(goalAmount('1,000,000원'),1000000);
  assert.equal(goalProgress(1000n,null),null);
  assert.equal(goalProgress(799n,1000).level,0);assert.equal(goalProgress(800n,1000).level,80);
  assert.equal(goalProgress(999n,1000).level,80);assert.equal(goalProgress(1000n,1000).level,100);
  assert.equal(goalProgress(1250n,1000).width,100);assert.equal(goalProgress(1250n,1000).percentage,'125');
  assert.match(goalProgress(1250n,1000).message,/250원/);
  assert.equal(goalProgress(BigInt(Number.MAX_SAFE_INTEGER)*3n,Number.MAX_SAFE_INTEGER).percentage,'300');
});

test('미설정 카드에는 요청한 안내 한 문장만 표시하고 설정 버튼으로 해당 월의 창을 연다',()=>{
  let data={amount:null};
  const h=harness('../src/features/ledger/components/LedgerGoalControl.tsx',{
    'react-native':{View:'View',Text:'Text',StyleSheet:{create:value=>value}},'@expo/vector-icons/Ionicons':'Ionicons',
    '../hooks/useLedgerGoal':{useLedgerGoal:()=>({data,loading:false,error:'',reload(){}})},
    '../../../shared/components/ui':{Button:'Button'},'../../../shared/components/ui/Sheet':'Sheet','../../../shared/components/form-ui':{},
    '../../../shared/components/feedback':{Banner:'Banner',Loading:'Loading'},
    '../../../shared/theme/tokens':{colors:{},layout:{},radius:{},spacing:{},textStyles:{},typography:{size:{},line:{}}},
    '../utils/ledger':{ledgerToday:()=> '2026-12-08'},
  });
  const props={month:'2026-12',expense:820000n};let tree=h.render(props);
  const text=nodes(tree).filter(node=>node.type==='Text').flatMap(node=>node.props.children).filter(value=>typeof value==='string');
  assert.equal(text.filter(value=>value==='이번 달 소비 목표를 정해보세요.').length,1);
  assert.equal(text.some(value=>value.includes('목표 대비')),false);assert.equal(nodes(tree).some(node=>node.props.accessibilityRole==='progressbar'),false);
  nodes(tree).find(node=>node.type==='Button').props.onPress();tree=h.render(props);
  assert.equal(nodes(tree).find(node=>typeof node.type==='function').props.month,'2026-12');
  data={amount:1000000};tree=h.render(props);
  assert.equal(nodes(tree).find(node=>node.props.accessibilityRole==='progressbar').props.accessibilityValue.now,82);
});

test('목표 알림은 해당 월 가계부, 말일 알림은 다음 달 설정으로 연결하며 잘못된 경로를 거부한다',()=>{
  assert.deepEqual(ledgerNotificationTarget('ledger_goal_threshold','ledger:2026-12'),{pathname:'/ledger',params:{month:'2026-12'}});
  assert.deepEqual(ledgerNotificationTarget('ledger_goal_reminder','ledger:2027-01'),{pathname:'/ledger',params:{goalMonth:'2027-01'}});
  for(const value of ['ledger:2026-13','ledger:2026-1','https://example.com',null])assert.equal(ledgerNotificationTarget('ledger_goal_reminder',value),null);
  assert.equal(ledgerNotificationTarget('invitation','ledger:2026-12'),null);
});

test('늦은 목표 조회와 저장 응답은 다른 월·계정의 목표를 덮어쓰지 않는다',async()=>{
  let token='alice';const gets=[],saves=[];
  const h=harness('../src/features/ledger/hooks/useLedgerGoal.ts',{
    'react-native':{AppState:{addEventListener:()=>({remove(){}})}},
    '../../user/hooks/AuthProvider':{useAuth:()=>({session:{token},requestAccount(){}})},
    '../api/ledger-goal':{ledgerGoalApi:(_request,account)=>({get:month=>{const pending={...deferred(),account,month};gets.push(pending);return pending.promise;},save:()=>{const pending=deferred();saves.push(pending);return pending.promise;}})},
  });
  h.render('2026-12');h.focus();const old=gets.at(-1);
  h.render('2026-11');const current=gets.at(-1);current.resolve({amount:200});await tick();old.resolve({amount:100});await tick();
  let state=h.render('2026-11');assert.equal(state.data.amount,200);
  const pendingSave=state.save({amount:300});const handled=assert.rejects(pendingSave,/화면이 바뀌었어요/);
  token='bob';state=h.render('2026-11');assert.equal(state.data,null);
  gets.at(-1).resolve({amount:500});await tick();saves.at(-1).resolve({amount:300});await handled;
  assert.equal(h.render('2026-11').data.amount,500);
});

test('목표 저장 실패와 재조회 오류는 기존 목표와 재시도할 수 있는 상태를 유지한다',async()=>{
  let rejectSave=false;const gets=[];
  const h=harness('../src/features/ledger/hooks/useLedgerGoal.ts',{
    'react-native':{AppState:{addEventListener:()=>({remove(){}})}},
    '../../user/hooks/AuthProvider':{useAuth:()=>({session:{token:'alice'},requestAccount(){}})},
    '../api/ledger-goal':{ledgerGoalApi:()=>({get:()=>{const p=deferred();gets.push(p);return p.promise;},save:async()=>{if(rejectSave)throw Error('offline');return {amount:300};}})},
  });
  h.render('2026-12');h.focus();gets.at(-1).resolve({amount:100});await tick();
  let state=h.render('2026-12');rejectSave=true;await assert.rejects(state.save({amount:300}),/offline/);assert.equal(h.render('2026-12').data.amount,100);
  const reload=state.reload();gets.at(-1).reject(Error('offline'));await reload;state=h.render('2026-12');assert.equal(state.data.amount,100);assert.equal(state.error,'offline');
  rejectSave=false;await state.save({amount:300});assert.equal(h.render('2026-12').data.amount,300);
});
