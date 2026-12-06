const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};

// Run the actual hooks with controlled focus, network completion and animation frames.
function harness(relative,exportName,imports={}){
 const slots=[],frames=new Map();let cursor=0,effects=[],focusCallback,focusCleanup,focused=false,frameId=0;
 const same=(a,b)=>a&&b&&a.length===b.length&&a.every((value,index)=>Object.is(value,b[index]));
 const useSlot=initial=>{const index=cursor++;if(!(index in slots))slots[index]=initial();return index;};
 const memo=(fn,deps)=>{const index=useSlot(()=>({})),value=slots[index];if(!same(value.deps,deps)){value.deps=deps;value.value=fn();}return value.value;};
 const effect=(fn,deps)=>{const index=useSlot(()=>({})),value=slots[index];if(!same(value.deps,deps)){value.deps=deps;effects.push(()=>{value.cleanup?.();value.cleanup=fn();});}};
 const react={
  createElement:(type,props,...children)=>({type,props:{...props,children}}),
  useRef:initial=>slots[useSlot(()=>({current:initial}))],
  useState:initial=>{const index=useSlot(()=>({value:typeof initial==='function'?initial():initial}));return [slots[index].value,next=>{slots[index].value=typeof next==='function'?next(slots[index].value):next;}];},
  useMemo:memo,useCallback:(fn,deps)=>memo(()=>fn,deps),useEffect:effect,useLayoutEffect:effect,
 };
 const router={useFocusEffect:callback=>{if(focusCallback!==callback)effects.push(()=>{focusCleanup?.();focusCallback=callback;focusCleanup=focused?callback():undefined;});},useRouter:()=>({})};
 const file=path.join(__dirname,relative),exports={};
 const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true},fileName:file}).outputText;
 vm.runInNewContext(source,{exports,Error,requestAnimationFrame:callback=>{frames.set(++frameId,callback);return frameId;},cancelAnimationFrame:id=>frames.delete(id),require:name=>{
  if(name==='react')return react;if(name==='expo-router')return router;
  if(name==='react-native')return {AppState:{addEventListener:()=>({remove(){}})}};
  if(name in imports)return imports[name];throw Error('Unexpected dependency: '+name);
 }});
 return {
  render(...args){cursor=0;effects=[];const value=exports[exportName](...args);effects.forEach(run=>run());return value;},
  focus(){focused=true;focusCleanup=focusCallback?.();},blur(){focused=false;focusCleanup?.();focusCleanup=undefined;},
  frames(){const callbacks=[...frames.values()];frames.clear();callbacks.forEach(run=>run());},
 };
}
const scroll=y=>({nativeEvent:{contentOffset:{y}}});

test('detail return restores the prior offset after refresh, ignoring hidden-list resets',()=>{
 const h=harness('../src/features/spending/hooks/useSpendingListPosition.ts','useSpendingListPosition');
 let position=h.render('same-query',true);const restored=[];
 position.listRef.current={scrollToOffset:value=>restored.push(value.offset)};
 h.focus();h.frames();position.onScroll(scroll(1480));h.blur();
 position.onScroll(scroll(0));position=h.render('same-query',false);h.focus();h.frames();
 position.onScroll(scroll(0));assert.equal(restored.length,1);
 position=h.render('same-query',true);h.frames();assert.equal(restored.at(-1),1480);
});

test('changing filters starts at the top and blurred screens cancel pending restoration',()=>{
 const h=harness('../src/features/spending/hooks/useSpendingListPosition.ts','useSpendingListPosition');
 let position=h.render('all',true);const restored=[];
 position.listRef.current={scrollToOffset:value=>restored.push(value.offset)};
 h.focus();h.frames();position.onScroll(scroll(900));
 h.render('personal',false);h.render('personal',true);h.blur();h.frames();assert.equal(restored.length,1);
 h.focus();h.frames();assert.equal(restored.at(-1),0);
});

test('manual scrolling while a return refresh is pending takes precedence over restoration',()=>{
 const h=harness('../src/features/spending/hooks/useSpendingListPosition.ts','useSpendingListPosition');
 let position=h.render('same',true);const restored=[];
 position.listRef.current={scrollToOffset:value=>restored.push(value.offset)};
 h.focus();h.frames();position.onScroll(scroll(900));h.blur();
 position=h.render('same',false);h.focus();position.onScrollBeginDrag(scroll(900));position.onScroll(scroll(1200));
 h.render('same',true);h.frames();assert.equal(restored.length,1);
 h.blur();h.focus();h.frames();assert.equal(restored.at(-1),1200);
});

test('personal refresh keeps loaded rows, while new ranges and accounts never reuse them',async()=>{
 let token='account-a';const requests=[];
 const h=harness('../src/features/ledger/hooks/useLedgerSpending.ts','useLedgerSpending',{
  '../../user/hooks/AuthProvider':{useAuth:()=>({session:{token},requestAccount:()=>{}})},
  '../api/ledger':{ledgerApi:(_request,account)=>({spending:()=>{const next={...deferred(),account};requests.push(next);return next.promise;}})},
 });
 let state=h.render('2026-12-01','2026-12-31',true);h.focus();
 const items=[{id:'private-a'}];requests.at(-1).resolve({items});await tick();
 state=h.render('2026-12-01','2026-12-31',true);assert.equal(state.items,items);
 const refresh=state.reload();state=h.render('2026-12-01','2026-12-31',true);
 assert.equal(state.loading,true);assert.equal(state.items,items);
 requests.at(-1).reject(Error('offline'));await refresh;
 state=h.render('2026-12-01','2026-12-31',true);assert.equal(state.items,items);assert.equal(state.error,'offline');
 state=h.render('2027-01-01','2027-01-31',true);assert.equal(state.items,null);const old=requests.at(-1);
 token='account-b';state=h.render('2027-01-01','2027-01-31',true);assert.equal(state.items,null);
 old.resolve({items});await tick();assert.equal(h.render('2027-01-01','2027-01-31',true).items,null);
 requests.at(-1).resolve({items:[]});await tick();assert.equal(h.render('2027-01-01','2027-01-31',true).items.length,0);
});

test('spending keeps its complete result during refresh and failure, scoped to account and filters',()=>{
 let token='a',personal={items:[{id:'personal'}],loading:false,error:''};
 const range={start:'2026-12-01',end:'2026-12-06'};
 const h=harness('../src/pages/spending/SpendingScreen.js','default',{
  '../../features/user/hooks/AuthProvider':{useAuth:()=>({session:{token,user:{id:token}}})},
  '../../features/spending/components/SpendingView':'SpendingView',
  '../../features/account/hooks/AccountProvider':{useAccount:()=>({db:{events:[]},ready:true,sharingLoaded:true,pendingSaves:0})},
  '../../features/expense/hooks/CategoryProvider':{useCategories:()=>({items:[],loading:false})},
  '../../features/ledger/hooks/useLedgerSpending':{useLedgerSpending:()=>personal},
  '../../features/ledger/utils/ledger':{ledgerToday:()=> '2026-12-06'},
  '../../features/spending/utils/integrated-spending':{spendingQueryRange:value=>value,integratedSpendingRecords:items=>({records:items,groupRecords:[],missingGroups:[],issues:[]}),integratedSpendingSummary:records=>({records,groups:[],amount:100n}),integratedSpendingTrend:()=>[],integratedClosedSpendingGroups:()=>[]},
  '../../features/expense/utils/expense-categories':{selectableExpenseCategories:()=>[]},
  '../../features/group/utils/shared-groups':{canEditGroup:()=>true},
  '../../features/spending/utils/spending':{spendingPeriod:()=>range,groupSpendingBreakdowns:()=>({personal:[],total:[]})},
 });
 const initial=h.render().props.result;
 personal={items:null,loading:true,error:''};let props=h.render().props;
 assert.equal(props.result.summary,initial.summary);assert.equal(props.result.detailGroups,initial.detailGroups);
 personal={items:null,loading:false,error:'offline'};props=h.render().props;
 assert.equal(props.result.summary,initial.summary);assert.equal(props.result.error,'offline');
 props.onFilters({source:'personal',eventId:'',categoryId:''});assert.equal(h.render().props.result.summary,undefined);
 token='b';assert.equal(h.render().props.result.summary,undefined);
});
