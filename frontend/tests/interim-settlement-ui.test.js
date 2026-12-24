const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const {settleEvent}=require('../src/features/settlement/utils/settlement');
const theme={colors:{},layout:{content:720},radius:{card:12},spacing:{xl:24,xxl:32,lg:16,md:12,sm:8},textStyles:{}};
const react={createElement:(type,props,...children)=>({type,props:{...props,children}}),Fragment:'Fragment',useState:value=>[value,()=>{}],useRef:value=>({current:value}),useCallback:fn=>fn};

function load(relative,imports){
 const file=path.join(__dirname,relative),exports={};
 const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true},fileName:file}).outputText;
 vm.runInNewContext(source,{exports,require:name=>{if(name==='react')return react;if(name in imports)return imports[name];throw Error('Unexpected import: '+name);}});
 return exports.default;
}

function event(patch={}){
 return {id:'group',name:'모임',closed:false,people:[{id:'a',name:'가람'},{id:'b',name:'나래'}],
  expenses:[{id:'meal',name:'식사',date:'2026-12-01',payer:'b',amount:20000,items:[{mode:'equal',amount:20000,people:['a','b']}]}],
  payments:[{id:'old',from:'a',to:'b',amount:1000,kind:'interim',at:'2026-12-01T00:00:00Z',voided:false}],...patch};
}

test('진행 중인 모임 카드는 중간정산을 열고 종료된 모임은 정산 내역을 열며 모임 상태를 바꾸지 않는다',()=>{
 const routes=[],open=event(),shared=event({id:'shared:trip',readOnly:true}),closed=event({id:'closed',closed:true}),completed=event({id:'done',closed:true,settlementFinalized:true});
 const events=[open,shared,closed,completed],before=JSON.stringify(events);
 const Component=load('../src/features/group/components/GroupsList.tsx',{
  'react-native':{Pressable:'Pressable',SectionList:'SectionList',View:'View',Text:'Text',StyleSheet:{create:value=>value}},
  '@expo/vector-icons/Ionicons':'Icon',
  '../../../shared/components/ui':{AmountText:'AmountText',AvatarStack:'AvatarStack',Button:'Button',EmptyState:'EmptyState',formatAmount:String},
  '../../../shared/theme/tokens':{...theme,typography:{size:{}}},
  '../../../shared/hooks/useListRefresh':()=>({}),
  '../../settlement/components/BalanceSummaryCard':'BalanceSummaryCard',
  '../../settlement/utils/personal-settlement':require('../src/features/settlement/utils/personal-settlement'),
  '../../../shared/utils/won':require('../src/shared/utils/won'),
  '../utils/group-actions':require('../src/features/group/utils/group-actions'),
  '../utils/travel-settings':require('../src/features/group/utils/travel-settings'),
  '../utils/group-status':require('../src/features/group/utils/group-status'),
  '../../../shared/utils/display-date':require('../src/shared/utils/display-date'),
 });
 const list=Component({events,userId:'user',onSettle:id=>routes.push(id)}).props;
 const cards=list.sections.flatMap(section=>section.data.map(item=>({event:item,tree:list.renderItem({item})})));
 assert.equal(cards.length,3);
 for(const card of cards){
  const button=nodes(card.tree,'Button')[0];
  assert.equal(text({props:button}),card.event.closed?'정산 내역':'중간정산');
  assert.equal(button.accessibilityLabel,`${card.event.name} ${card.event.closed?'정산 내역':'중간정산'}`);
  button.onPress();
 }
 assert.deepEqual(routes,['group','shared:trip','closed']);assert.equal(JSON.stringify(events),before);
});
function nodes(tree,type){
 if(!tree||typeof tree!=='object')return [];
 return [...(tree.type===type?[tree.props]:[]),...(tree.props?.children||[]).flat(Infinity).flatMap(child=>nodes(child,type))];
}
const text=tree=>typeof tree==='string'||typeof tree==='number'?String(tree):(tree?.props?.children||[]).flat(Infinity).map(text).join('');

function view(model,extra={}){
 const writes=[];
 const Component=load('../src/features/settlement/components/SettlementView.tsx',{
  'react-native':{SectionList:'SectionList',View:'View',Text:'Text',StyleSheet:{create:value=>value}},
  '../../../shared/components/ui':{AmountText:'AmountText',Avatar:'Avatar',Button:'Button'},'./PersonBreakdown':{PersonBreakdown:'PersonBreakdown'},
  '../../../shared/components/feedback':{Banner:'Banner'},'../../../shared/theme/tokens':theme,
  '../utils/settlement-member-cards':require('../src/features/settlement/utils/settlement-member-cards'),'../../group/utils/shared-groups':require('../src/features/group/utils/shared-groups'),
  '../../../shared/utils/won':require('../src/shared/utils/won'),
  '../../../shared/utils/display-date':require('../src/shared/utils/display-date'),
 });
 const tree=Component({event:model,result:settleEvent(model),currentMemberId:'a',onRecord:value=>writes.push(['record',value]),onVoid:value=>writes.push(['void',value]),onCopy:()=>{},...extra});
 const list=nodes(tree,'SectionList')[0];
 const rendered=[list.ListHeaderComponent,list.ListFooterComponent,...list.sections.flatMap(section=>section.data.map(item=>list.renderItem({item,section})))];
 const buttons=rendered.flatMap(tree=>nodes(tree,'Button'));
 return {list,buttons,writes};
}

test('open groups show balances and historical payments without payment or request actions',()=>{
 const model=event(),before=JSON.stringify(model),{list,buttons}=view(model);
 assert.deepEqual(buttons,[]);
 const cards=list.sections.flatMap(section=>section.data);
 assert.equal(cards.flatMap(card=>card.payments)[0],model.payments[0]);
 assert.equal(cards.flatMap(card=>card.transfers)[0].amount,9000);
 assert.equal(JSON.stringify(model),before);
 assert.ok(view(event({payments:[]})).list.sections.every(section=>section.data.every(card=>!card.payments.length)));
});

test('closed group owners retain payment confirmation and cancellation',()=>{
 const {buttons,writes}=view(event({closed:true}));
 buttons.find(button=>text({props:button})==='입금 확인').onPress();
 buttons.find(button=>text({props:button})==='잘못 확인한 기록 취소').onPress();
 assert.equal(writes[0][0],'record');assert.equal(writes[0][1].amount,9000);assert.deepEqual(writes[1],['void','old']);
});

test('members and finalized groups remain read-only after closing',()=>{
 for(const patch of [{readOnly:true},{settlementFinalized:true}]){
  const {buttons}=view(event({closed:true,...patch}));
  assert.deepEqual(buttons,[]);
 }
});

test('최종 정산 첫 화면은 모임 전체 송금액과 내 받을 돈을 구별하고 완료 후 0원을 중립색으로 보여준다',()=>{
 const fixture=require('../../docs/testing/settlement-cases.json');
 const model={...fixture.event,closed:true};
 const header=view(model).list.ListHeaderComponent;
 assert.match(text(header),/내가 받을 돈내가 보낼 돈/);
 const amounts=nodes(header,'AmountText');
 assert.equal(amounts[0].formattedValue,'15,000원');assert.equal(amounts[0].tone,'positive');
 assert.equal(amounts[1].formattedValue,'0원');assert.equal(amounts[1].tone,'neutral');
 assert.match(text(header),/모임 전체 남은 송금 2건 · 25,000원/);
 const paid=nodes(view(paidEvent()).list.ListHeaderComponent,'AmountText');
 assert.ok(paid.every(amount=>amount.formattedValue==='0원'&&amount.tone==='neutral'));
 const unlinked=view(model,{currentMemberId:null}).list.ListHeaderComponent;
 assert.equal(nodes(unlinked,'AmountText').length,0);assert.match(text(unlinked),/내 멤버가 연결되지 않았어요/);
});

function screen(model,{finalizeImpl,copyImpl,blocked=false}={}){
 const writes=[],finalized=[],copied=[],toasts=[];
 const Component=load('../src/pages/settlement/SettleScreen.js',{
  '../../features/settlement/components/SettlementView':'SettlementView','react-native':{View:'View'},
  'expo-router':{Stack:{Screen:'StackScreen'},useFocusEffect:()=>{},usePreventRemove:()=>{},useLocalSearchParams:()=>({id:model.id}),useRouter:()=>({})},
  'expo-clipboard':{setStringAsync:async value=>{copied.push(value);return copyImpl?copyImpl(value):true;}},
  '@expo/vector-icons/Ionicons':'Icon','../../shared/components/ui':{Button:'Button'},'../../shared/theme/tokens':theme,
  '../../features/account/hooks/AccountProvider':{useAccount:()=>({db:{events:[model]},recordPayment:async(...args)=>writes.push(args),voidPayment:async()=>{},finalizeSettlement:async id=>{finalized.push(id);await finalizeImpl?.(id);},setToast:(...args)=>toasts.push(args)})},
  '../../shared/utils/workspace':{won:value=>String(value),confirm:(_title,_body,action)=>action()},'../../features/account/components/Screen':{Missing:'Missing'},
  '../../shared/components/feedback':{Banner:'Banner'},'../../features/group/hooks/useSharedGroupUpdates':{useSharedGroupUpdates:()=>({event:model,blocked,canUseCurrent:()=>!blocked})},
  '../../features/group/components/SharedGroupUpdateNotice':'SharedGroupUpdateNotice','../../features/user/hooks/AuthProvider':{useAuth:()=>({session:{user:{id:'user'}}})},
  '../../features/spending/utils/spending':{spendingMemberId:()=> 'a'},'../../features/settlement/utils/settlement':require('../src/features/settlement/utils/settlement'),
  '../../features/settlement/utils/settlement-summary':require('../src/features/settlement/utils/settlement-summary'),
  '../../features/group/utils/shared-groups':require('../src/features/group/utils/shared-groups'),
 });
 const tree=Component();
 return {props:nodes(tree,'SettlementView')[0],header:nodes(tree,'StackScreen')[0].options,writes,finalized,copied,toasts};
}

test('open settlement pages provide no mutation callbacks or interim request',()=>{
 const {props}=screen(event());
 assert.equal(props.onRecord,undefined);assert.equal(props.onVoid,undefined);assert.equal(props.onRequest,undefined);
});

test('a stale final-payment callback refuses to record when the group is no longer closed',async()=>{
 const model=event({closed:true}),{props,writes}=screen(model);
 model.closed=false;await props.onRecord({from:'a',to:'b',amount:9000});
 assert.equal(writes.length,0);
 model.closed=true;await props.onRecord({from:'a',to:'b',amount:9000});
 assert.equal(writes.length,1);assert.equal(writes[0][0],model.id);
 model.readOnly=true;await props.onRecord({from:'a',to:'b',amount:9000});assert.equal(writes.length,1);
});

const paidEvent=patch=>event({closed:true,payments:[{id:'paid',from:'a',to:'b',amount:10000,kind:'final',at:'2026-12-01T00:00:00Z'}],...patch});

test('settled owners get a finalize button at the very bottom of the final statement',()=>{
 let calls=0;
 const {list}=view(paidEvent(),{onFinalize:()=>calls++});
 const last=list.ListFooterComponent.props.children.flat(Infinity).at(-1);
 assert.equal(last.type,'Button');assert.equal(text(last),'정산 완료');last.props.onPress();assert.equal(calls,1);
 for(const model of [event({closed:true}),paidEvent({closed:false}),paidEvent({readOnly:true}),paidEvent({settlementFinalized:true})]){
  const {buttons}=view(model,{onFinalize:()=>assert.fail('Not eligible')});
  assert.ok(!buttons.some(button=>text({props:button})==='정산 완료'));
  assert.equal(screen(model).props.onFinalize,undefined);
 }
});

test('finalization uses the existing save action and refuses duplicate or stale confirmation',async()=>{
 let release;const saved=new Promise(resolve=>{release=resolve;});
 const model=paidEvent(),{props,finalized}=screen(model,{finalizeImpl:()=>saved});
 const first=props.onFinalize();await props.onFinalize();assert.deepEqual(finalized,[model.id]);
 release();await first;
 model.closed=false;await props.onFinalize();assert.equal(finalized.length,1);
});

test('member cards keep each transfer next to one confirmation and disable all actions while saving or refreshing',()=>{
 const model=event({closed:true});
 const {list,buttons}=view(model);
 assert.equal(list.sections.length,2);
 assert.equal(list.sections[0].title,'내 정산');
 const card=list.renderItem({item:list.sections[0].data[0]});
 assert.match(text(card),/가람 → 나래/);
 assert.equal(nodes(card,'Button').filter(button=>text({props:button})==='입금 확인').length,1);
 assert.equal(buttons.filter(button=>text({props:button})==='입금 확인').length,settleEvent(model).transfers.length);
 for(const extra of [{pendingPayment:{transfer:settleEvent(model).transfers[0]}},{blocked:true},{finalizing:true}]){
  assert.ok(view(model,extra).buttons.every(button=>button.disabled));
 }
});

test('the header copies a statement in all states and reports clipboard failures without claiming success',async()=>{
 for(const model of [event(),event({closed:true}),paidEvent({settlementFinalized:true}),event({closed:true,readOnly:true})]){
  const {header,copied,toasts}=screen(model),button=header.headerRight();
  assert.equal(text(button),'복사');
  assert.equal(button.props.accessibilityLabel,'정산 내역 복사');
  await button.props.onPress();assert.equal(copied.length,1);
  assert.match(copied[0],model.settlementFinalized?/정산 완료 내역/:model.closed?/정산 요청 내역/:/현재까지 입력된 지출 기준/);
  assert.equal(toasts[0][0],'정산 내역을 복사했어요.');
 }
 const failed=screen(event(),{copyImpl:()=>false});await failed.header.headerRight().props.onPress();
 assert.equal(failed.toasts[0][1],'error');
 const stale=screen(event(),{blocked:true});assert.equal(stale.header.headerRight().props.disabled,true);
 await stale.header.headerRight().props.onPress();assert.equal(stale.copied.length,0);
});
