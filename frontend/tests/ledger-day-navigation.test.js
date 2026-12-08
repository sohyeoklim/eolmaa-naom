const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const {createRequire}=require('node:module');

function screen(relative,imports={}) {
  const slots=[];let cursor=0;
  const react={Fragment:'Fragment',createElement:(type,props,...children)=>({type,props:{...props,children}}),useEffect:()=>{},useMemo:fn=>fn(),useState:initial=>{
    const index=cursor++;
    if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;
    return [slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];
  }};
  const file=path.resolve(__dirname,relative),exports={};
  const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true},fileName:file}).outputText;
  const native={View:'View',Text:'Text',Pressable:'Pressable',ScrollView:'ScrollView',FlatList:'FlatList',StyleSheet:{create:value=>value}};
  const common={react,'react-native':native,'@expo/vector-icons/Ionicons':'Ionicons',
    '../../../shared/components/ui':{Button:'Button',EmptyState:'EmptyState',AmountText:'AmountText'},
    '../../../shared/components/ui/Sheet':'Sheet','../../../shared/theme/tokens':{colors:{},layout:{},radius:{},spacing:{},textStyles:{}}};
  vm.runInNewContext(source,{exports,require:name=>name in imports?imports[name]:name in common?common[name]:createRequire(file)(name)});
  return {render(props){cursor=0;return exports.default(props);},exports};
}
function nodes(tree) {
  if(Array.isArray(tree))return tree.flatMap(nodes);
  return tree&&typeof tree==='object'&&tree.props?[tree,...nodes(tree.props.children)]:[];
}
const filterLedgerEntries=screen('../src/features/ledger/utils/ledger-history.ts').exports.filterLedgerEntries;
const tokens={spacing:{},textStyles:{}};
const personal={key:'personal:p',id:'p',source:'personal',kind:'expense',category:'meal',date:'2026-11-02',amount:5000,title:'점심'};
const group={...personal,key:'group:g:e',id:'e',eventId:'g',eventName:'모임',source:'group',amount:30000,total:120000,paid:0};
const income={...personal,key:'personal:i',id:'i',kind:'income',category:'salary',amount:2000000};
const otherDate={...personal,key:'personal:other',id:'other',date:'2026-11-03'};

test('달력 날짜 선택은 필터와 함께 별도 페이지를 열고 이전 달 상태를 유지한다',()=>{
  const pushes=[];
  const h=screen('../src/pages/ledger/LedgerPage.tsx',{
    'expo-router':{useLocalSearchParams:()=>({}),useRouter:()=>({push:value=>pushes.push(value)})},
    '../../features/ledger/hooks/useIntegratedLedger':{useIntegratedLedger:()=>({result:{entries:[],categories:[]}})},
    '../../features/expense/hooks/CategoryProvider':{useCategories:()=>({})},
    '../../features/ledger/components/LedgerLayout':'LedgerLayout','../../features/ledger/components/LedgerSummary':'LedgerSummary',
    '../../features/ledger/components/LedgerHistory':'LedgerHistory','../../features/ledger/components/LedgerSourceNotice':'LedgerSourceNotice',
    '../../shared/components/feedback':{},'../../shared/components/ui':{Button:'Button'},'../../shared/theme/tokens':tokens,
    '../../features/ledger/utils/ledger':{ledgerToday:()=> '2026-12-08',shiftLedgerMonth:()=> '2026-11'},
  });
  nodes(h.render()).find(node=>node.props.accessibilityLabel==='이전 달').props.onPress();
  const history=nodes(h.render()).find(node=>node.type==='LedgerHistory');
  assert.equal(history.props.month,'2026-11');
  history.props.onOpenDay('2026-11-02',{source:'group',kind:'expense',category:'meal'});
  assert.equal(JSON.stringify(pushes),JSON.stringify([{pathname:'/ledger/day/[date]',params:{date:'2026-11-02',source:'group',kind:'expense',category:'meal'}}]));
  assert.equal(nodes(h.render()).find(node=>node.type==='LedgerHistory').props.month,'2026-11');
});

test('달력은 선택한 날짜와 필터를 전달하고 인라인 내역 목록을 표시하지 않는다',()=>{
  const opened=[];
  const h=screen('../src/features/ledger/components/LedgerHistory.tsx',{
    './LedgerCalendar':'LedgerCalendar','../utils/ledger-history':{filterLedgerEntries},'../utils/ledger':{ledgerToday:()=> '2026-12-08'},
  });
  const props={month:'2026-11',entries:[personal,group,income],categories:[{id:'meal',label:'식사'}],onOpenDay:(...values)=>opened.push(values)};
  nodes(h.render(props)).find(node=>node.type==='Pressable'&&node.props.key==='group').props.onPress();
  nodes(h.render(props)).find(node=>node.type==='Pressable'&&node.props.key==='meal').props.onPress();
  const calendar=nodes(h.render(props)).find(node=>node.type==='LedgerCalendar');
  assert.deepEqual(Array.from(calendar.props.entries,entry=>entry.key),[group.key]);
  calendar.props.onSelect('2026-11-02');
  assert.equal(JSON.stringify(opened),JSON.stringify([['2026-11-02',{kind:'expense',source:'group',category:'meal'}]]));
  assert.equal(nodes(h.render(props)).find(node=>node.type==='LedgerCalendar').props.selected,'2026-11-02');
  assert.equal(nodes(h.render(props)).some(node=>node.type==='IntegratedEntryRow'||node.type==='EmptyState'),false);
});

function dayPage(params,result) {
  const months=[],pushes=[];
  const h=screen('../src/pages/ledger/LedgerDayPage.tsx',{
    'expo-router':{useLocalSearchParams:()=>params,useRouter:()=>({push:value=>pushes.push(value),replace:()=>{}})},
    '../../features/ledger/hooks/useIntegratedLedger':{useIntegratedLedger:month=>{months.push(month);return {result,loading:!result};}},
    '../../features/expense/hooks/CategoryProvider':{useCategories:()=>({})},
    '../../features/ledger/utils/ledger-history':{filterLedgerEntries},
    '../../features/ledger/components/LedgerDayHistory':'LedgerDayHistory','../../features/ledger/components/LedgerLayout':'LedgerLayout',
    '../../features/ledger/components/LedgerSourceNotice':'LedgerSourceNotice','../../shared/components/feedback':{Banner:'Banner',Loading:'Loading'},
    '../../shared/components/ui':{EmptyState:'EmptyState'},'../../features/ledger/utils/ledger':{ledgerToday:()=> '2026-12-08'},
  });
  const route=h.render();
  const tree=typeof route.type==='function'?route.type(route.props):route;
  return {tree,months,pushes};
}

test('일별 페이지는 해당 날짜의 개인·모임 내역을 모두 표시하고 원본 상세와 날짜가 지정된 기록 화면으로 연결한다',()=>{
  const entries=[personal,group,income,otherDate];
  const {tree,months,pushes}=dayPage({date:'2026-11-02'},{entries});
  assert.deepEqual(months,['2026-11']);
  assert.deepEqual(Array.from(tree.props.entries,entry=>entry.key),[personal.key,group.key,income.key]);
  tree.props.onOpen(personal);tree.props.onOpen(group);tree.props.onNew();
  assert.equal(JSON.stringify(pushes),JSON.stringify([
    {pathname:'/ledger/[id]',params:{id:'p'}},{pathname:'/expense/[id]',params:{id:'e',groupId:'g'}},{pathname:'/ledger/new',params:{date:'2026-11-02'}},
  ]));
  const filtered=dayPage({date:'2026-11-02',source:'group',kind:'expense',category:'meal'},{entries});
  assert.deepEqual(Array.from(filtered.tree.props.entries,entry=>entry.key),[group.key]);
  assert.equal(filtered.tree.props.filtered,true);
});

test('빈 날짜는 빈 목록, 로딩 중에는 미확정 상태로 구분하고 잘못된 날짜는 조회하지 않는다',()=>{
  assert.equal(dayPage({date:'2026-11-02'},{entries:[]}).tree.props.entries.length,0);
  assert.equal(dayPage({date:'2026-11-02'},null).tree.props.entries,null);
  for(const date of [undefined,['2026-11-02'],'2026-02-30','1899-12-31','2026-12-09']) {
    const result=dayPage({date},null);
    assert.deepEqual(result.months,[]);
    assert.equal(nodes(result.tree).some(node=>node.type==='EmptyState'),true);
  }
});
