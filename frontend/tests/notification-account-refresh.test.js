const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve;const promise=new Promise(done=>{resolve=done;});return {promise,resolve};};

// Run the real providers and ledger hook with persistent hook slots and Context subscriptions.
function hooks(){
  let current;
  const hosts=[];
  const same=(left,right)=>left&&right&&left.length===right.length&&left.every((value,index)=>Object.is(value,right[index]));
  const react={
    createElement:(type,props,...children)=>({type,props:{...props,children}}),
    createContext(value){const context={value};context.Provider={context};return context;},
    useContext(context){current.contexts.set(context,context.value);return context.value;},
    useState(initial){
      const host=current,index=host.cursor++;
      if(!(index in host.slots))host.slots[index]=typeof initial==='function'?initial():initial;
      return [host.slots[index],next=>{
        const value=typeof next==='function'?next(host.slots[index]):next;
        if(!Object.is(value,host.slots[index])){host.slots[index]=value;host.dirty=true;}
      }];
    },
    useRef(initial){const index=current.cursor++;return current.slots[index]??(current.slots[index]={current:initial});},
    useMemo(factory,deps){const index=current.cursor++,previous=current.slots[index];if(!previous||!same(previous.deps,deps))current.slots[index]={deps,value:factory()};return current.slots[index].value;},
    useCallback(callback,deps){return react.useMemo(()=>callback,deps);},
    useEffect(effect,deps){
      const host=current,index=host.cursor++,previous=host.slots[index];
      if(!previous||!same(previous.deps,deps))host.effects.push(()=>{previous?.cleanup?.();host.slots[index]={deps,cleanup:effect()};});
    },
    useLayoutEffect(effect,deps){return react.useEffect(effect,deps);},
  };
  function publish(tree){
    if(!tree||typeof tree!=='object')return;
    if(tree.type?.context)tree.type.context.value=tree.props.value;
    for(const child of (tree.props?.children||[]).flat(Infinity))publish(child);
  }
  return {react,host(render){
    const host={slots:[],contexts:new Map(),effects:[],dirty:true,renders:0,render(){
      current=host;host.cursor=0;host.contexts.clear();host.dirty=false;host.renders++;
      host.output=render();publish(host.output);current=null;
      while(host.effects.length)host.effects.shift()();
      return host.output;
    },unmount(){for(const slot of host.slots)slot?.cleanup?.();}};
    hosts.push(host);return host;
  },flush(){
    for(let pass=0;pass<20;pass++){
      let changed=false;
      for(const host of hosts)if(host.dirty||[...host.contexts].some(([context,value])=>!Object.is(value,context.value))){host.render();changed=true;}
      if(!changed)return;
    }
    throw Error('Unexpected render loop');
  }};
}

function load(relative,react,imports,globals={}){
  const file=path.join(__dirname,relative),exports={};
  const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  vm.runInNewContext(source,{exports,Error,...globals,require(name){if(name==='react')return react;if(name in imports)return imports[name];if(name.startsWith('.'))return require(path.resolve(path.dirname(file),name));throw Error('Unexpected import: '+name);}});
  return exports;
}

function setup(){
  const h=hooks(),listeners=new Set(),timers=new Set(),calls=[];
  const appState={currentState:'active',addEventListener(_name,listener){listeners.add(listener);return {remove:()=>listeners.delete(listener)};}};
  const event={id:'trip',name:'여행',closed:false,settlementMethod:'net',people:[{id:'self:user',name:'나'},{id:'friend',name:'친구'}],
    expenses:[{id:'meal',name:'식사',date:'2026-12-01',payer:'friend',amount:20000,items:[{mode:'equal',amount:20000,people:['self:user','friend']}]}],payments:[]};
  const db={friends:[],groups:[],events:[event]},sharing={owned:[],joined:[],invitations:[]};
  let notificationResult={items:[],unread:0,pushAvailable:true,pushEnabled:false},notificationFailure=false,notificationRequest=null,saveRequest=null,revision=0;
  const auth={session:{token:'session',user:{id:'user'}},requestAccount:async(route,body,token)=>{
    calls.push({route,body,token});
    if(route==='/api/notifications'){
      if(notificationFailure)throw Error('offline');
      return notificationRequest?notificationRequest.promise:notificationResult;
    }
    if(route==='/api/notifications/read'||route==='/api/notifications/device')return null;
    if(route==='/api/shared-groups')return sharing;
    if(route==='/api/account-data'){
      if(body){if(saveRequest)await saveRequest.promise;return {revision:++revision};}
      return {data:db,revision};
    }
    throw Error('Unexpected request: '+route);
  }};
  const authImport={useAuth:()=>auth};
  const notifications=load('../src/features/notification/hooks/NotificationProvider.tsx',h.react,{
    'react-native':{AppState:appState},'../../user/hooks/AuthProvider':authImport,
  },{setInterval(callback,delay){assert.equal(delay,60000);timers.add(callback);return callback;},clearInterval:callback=>timers.delete(callback)});
  const notificationHost=h.host(()=>notifications.default({children:null}));
  const account=load('../src/features/account/hooks/AccountProvider.js',h.react,{
    'react-native':{AppState:appState},'expo-router':{useIsFocused:()=>true},'../../user/hooks/AuthProvider':authImport,
    '../../notification/hooks/NotificationProvider':notifications,'../../../shared/components/ui/ToastProvider':{useToast:()=>toast},
    '../../friend/api/member-friends':{memberFriendsApi:()=>({list:async()=>({friends:[],incoming:[],outgoing:[]})})},
    '../../../shared/utils/workspace':{uid:()=> 'revision',validDate:()=>true,confirm(){}},
  });
  function toast(){}
  const accountHost=h.host(()=>account.default({children:null}));
  const personal={items:[],loading:false,error:'',reload:async()=>{}},categories={items:[]};
  let calculations=0;
  const {integratedLedger}=require('../src/features/ledger/utils/integrated-ledger');
  const ledger=load('../src/features/ledger/hooks/useIntegratedLedger.ts',h.react,{
    'expo-router':{useFocusEffect(){}},'../../user/hooks/AuthProvider':authImport,'../../account/hooks/AccountProvider':account,
    './useLedgerMonth':{useLedgerMonth:()=>personal},'../../expense/hooks/CategoryProvider':{useCategories:()=>categories},
    '../utils/integrated-ledger':{integratedLedger(...args){calculations++;return integratedLedger(...args);}},'../utils/ledger':{ledgerToday:()=> '2026-12-23'},
  });
  const ledgerHost=h.host(()=>ledger.useIntegratedLedger('2026-12'));
  const notificationView=h.host(()=>notifications.useNotifications());
  h.flush();
  return {...h,accountHost,notificationHost,notificationView,ledgerHost,appState,listeners,timers,calls,calculations:()=>calculations,
    notify(value){notificationResult=value;},failNotifications(value){notificationFailure=value;},delayNotifications(value){notificationRequest=value;},delaySave(value){saveRequest=value;},
    unmount(){notificationHost.unmount();accountHost.unmount();}};
}

test('알림 폴링·읽음·기기 설정·조회 오류는 가계부 재렌더링과 재집계를 일으키지 않는다',async()=>{
  const h=setup();await tick();h.flush();
  const account=h.accountHost.output.props.value,events=account.db.events,result=h.ledgerHost.output.result;
  const accountRenders=h.accountHost.renders,ledgerRenders=h.ledgerHost.renders,calculations=h.calculations();
  assert.equal(result.groupExpense,10000n);assert.equal(calculations,1);
  assert.equal('notifications' in account,false);
  h.notify({items:[{id:'new',kind:'reminder',title:'알림',body:'본문',read:false,createdAt:'2026-12-23'}],unread:1,pushAvailable:true,pushEnabled:false});
  for(const poll of h.timers)poll();await tick();h.flush();
  assert.equal(h.notificationView.output.notifications.unread,1);
  assert.equal(h.accountHost.renders,accountRenders);assert.equal(h.ledgerHost.renders,ledgerRenders);
  assert.equal(h.accountHost.output.props.value.db.events,events);assert.equal(h.ledgerHost.output.result,result);
  await h.notificationView.output.markNotificationsRead('new');
  await h.notificationView.output.configureDeviceNotifications(true,'device');h.flush();
  assert.equal(h.calls.find(call=>call.route==='/api/notifications/read').body.id,'new');
  assert.equal(h.calls.find(call=>call.route==='/api/notifications/device').body.token,'device');
  h.failNotifications(true);await h.notificationView.output.refreshNotifications();h.flush();
  assert.match(h.notificationView.output.notificationError,/알림을 불러오지 못했어요/);
  assert.equal(h.accountHost.renders,accountRenders);assert.equal(h.ledgerHost.renders,ledgerRenders);assert.equal(h.calculations(),calculations);
  assert.equal(h.notificationView.output.refreshNotifications,account.refreshNotifications);
  assert.equal(h.notificationView.output.markNotificationsRead,account.markNotificationsRead);
  h.unmount();assert.equal(h.timers.size,0);assert.equal(h.listeners.size,0);
});

test('Provider 재렌더링에서는 모임 참조를 유지하고 지출 저장 후에는 새 금액으로 재집계한다',async()=>{
  const h=setup();await tick();h.flush();
  const previous=h.accountHost.output.props.value.db.events,result=h.ledgerHost.output.result;
  h.accountHost.render();h.flush();
  assert.equal(h.accountHost.output.props.value.db.events,previous);assert.equal(h.ledgerHost.output.result,result);assert.equal(h.calculations(),1);
  const pending=deferred();h.delaySave(pending);
  const saving=h.accountHost.output.props.value.commitEvent('trip',false,event=>({...event,expenses:event.expenses.map(expense=>({...expense,amount:40000,items:[{...expense.items[0],amount:40000}]}))}));
  h.flush();assert.equal(h.ledgerHost.output.result,null);assert.equal(h.accountHost.output.props.value.db.events,previous);
  pending.resolve();await saving;h.flush();
  assert.notEqual(h.accountHost.output.props.value.db.events,previous);
  assert.equal(h.ledgerHost.output.result.groupExpense,20000n);assert.equal(h.ledgerHost.output.result.payable,20000n);assert.equal(h.calculations(),2);
  h.unmount();
});

test('알림은 백그라운드에서 폴링하지 않고 복귀 시 갱신하며 종료된 Provider에는 응답을 반영하지 않는다',async()=>{
  const h=setup();await tick();h.flush();
  const count=()=>h.calls.filter(call=>call.route==='/api/notifications').length;
  const initial=count();h.appState.currentState='background';for(const poll of h.timers)poll();await tick();assert.equal(count(),initial);
  h.appState.currentState='active';for(const listener of h.listeners)listener('active');await tick();h.flush();assert.equal(count(),initial+1);
  const pending=deferred();h.delayNotifications(pending);
  const refresh=h.notificationView.output.refreshNotifications();h.flush();
  h.unmount();pending.resolve({items:[],unread:999,pushAvailable:false,pushEnabled:false});await refresh;
  assert.equal(h.notificationHost.dirty,false);assert.equal(h.timers.size,0);assert.equal(h.listeners.size,0);
});
