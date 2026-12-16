const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const {createRequire}=require('node:module');
const {foreignAlcoholDraft}=require('../src/features/expense/utils/foreign-alcohol');
const {normalizeExpense}=require('../src/features/expense/utils/expense-draft');
const people=[{id:'a',name:'가람'},{id:'b',name:'나래'},{id:'c',name:'다온'}];
const paid={currency:'USD',minorAmount:1000,rate:'1350.1',rateDate:'2026-12-01'};
const draft=()=>({id:'bill',name:'저녁',payer:'a',category:'drinks',date:'2026-12-02',amount:'13501',alcoholSplit:true,items:[
 {id:'common',mode:'direct',people:people.map(p=>p.id),shares:{},foreignShares:{a:'3',b:'3',c:'2'}},
 {id:'alcohol',name:'술값',mode:'equal',amount:'',people:people.map(p=>p.id),exempt:['c'],shares:{},foreignAmount:'2'}]});
const clean=value=>JSON.parse(JSON.stringify(value));
function hooks(){
 const state=[];let cursor=0;
 return {reset:()=>{cursor=0;},react:{createElement:(type,props,...children)=>({type,props:{...props,children}}),Fragment:'Fragment',
  useState:initial=>{const index=cursor++;if(!(index in state))state[index]=typeof initial==='function'?initial():initial;return [state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},
  useRef:value=>{const index=cursor++;return state[index]??(state[index]={current:value});},useMemo:fn=>fn(),useEffect:()=>{}}};
}
function load(relative,react,imports,tail=''){
 const file=path.resolve(__dirname,relative),exports={},nativeRequire=createRequire(file);
 const source=ts.transpileModule(fs.readFileSync(file,'utf8')+tail,{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInNewContext(source,{exports,require:name=>name==='react'?react:name in imports?imports[name]:nativeRequire(name)});
 return exports;
}
function expand(tree){
 if(Array.isArray(tree))return tree.map(expand);
 if(!tree||typeof tree!=='object')return tree;
 if(typeof tree.type==='function')return expand(tree.type(tree.props));
 if(tree.type==='FlatList')return expand(tree.props.data.map((item,index)=>tree.props.renderItem({item,index})));
 return {...tree,props:{...tree.props,children:(tree.props.children||[]).map(expand)}};
}
function nodes(tree,type){
 if(Array.isArray(tree))return tree.flatMap(value=>nodes(value,type));
 if(!tree||typeof tree!=='object')return [];
 return [...(tree.type===type?[tree.props]:[]),...nodes(tree.props?.children||[],type)];
}
function editor(value,currency='USD',preview={},ask=(_title,_body,fn)=>fn()){
 const {react}=hooks(),changes=[];
 const theme={colors:{},spacing:{lg:16,sm:8,md:12,xs:4},typography:{size:{body:14}},layout:{},radius:{}};
 const {ExpenseEditor}=load('../src/features/expense/components/expense-ui.js',react,{
  'react-native':{View:'View',Text:'Text',FlatList:'FlatList',TouchableOpacity:'TouchableOpacity',StyleSheet:{create:value=>value}},
  '../../../shared/theme/tokens':theme,'../../../shared/theme/compat':{colors:{}},
  '../../../shared/components/feedback':{InlineError:'InlineError',Help:'Help',PersonSelect:'PersonSelect',Segments:'Segments'},
  '../../../shared/components/ui':{AmountText:'AmountText',AvatarStack:'AvatarStack'},
  '../../../shared/components/form-ui':{styles:{},Input:'Input',MoneyInput:'MoneyInput',People:'People',Action:'Action'},
  '../../../shared/components/CalendarField':{CalendarField:'CalendarField'},
  './CategoryPicker':'CategoryPicker','./RatioSplitFields':'RatioSplitFields','../../../shared/components/ui/InfoTip':'InfoTip',
  '../hooks/CategoryProvider':{useCategories:()=>({items:[]})},
 });
 const tree=expand(ExpenseEditor({draft:value,setDraft:next=>changes.push(next),event:{type:'여행',start:'2026-12-01',end:'2026-12-03',people},
  preview,fields:{current:{}},foreign:currency!=='KRW',currency,minorAmount:1000,ask,notify:()=>{}}));
 return {tree,changes};
}

test('해외 술값 제외와 금액 입력은 같은 통화와 소수 키보드를 쓰고 메뉴 입력을 요구하지 않는다',()=>{
 const value=draft(),{tree,changes}=editor(value);
 const inputs=nodes(tree,'Input');
 assert.ok(!inputs.some(input=>input.label.includes('메뉴')));
 const alcohol=inputs.find(input=>input.label==='술값 (USD)');
 assert.equal(alcohol.numeric,false);assert.equal(alcohol.inputMode,'decimal');alcohol.onChangeText('2.15');
 assert.equal(changes.at(-1).items[1].foreignAmount,'2.15');
 const common=inputs.find(input=>input.label==='가람 부담액 (USD)');
 assert.equal(common.numeric,false);common.onChangeText('3.25');
 assert.equal(changes.at(-1).items[0].foreignShares.a,'3.25');
 assert.ok(nodes(tree,'People').find(input=>input.selected===value.items[1].exempt).people.length===3);
 assert.ok(!JSON.stringify(tree).includes('메뉴 · 항목 추가'));
 const yen=nodes(editor(value,'JPY').tree,'Input').find(input=>input.label==='술값 (JPY)');
 assert.equal(yen.inputMode,'numeric');
 const won=nodes(editor(value,'KRW').tree,'Input').find(input=>input.label==='술값 (원)');
 assert.equal(won.numeric,true);
});

test('금액 분할로 전환하고 술값 조건을 켜도 현지 통화 입력값과 멤버를 유지한다',()=>{
 const value=draft();value.alcoholSplit=undefined;value.items=value.items.slice(0,1);
 const {tree,changes}=editor(value,'USD',{expense:{items:value.items}});
 nodes(tree,'TouchableOpacity').find(button=>button.accessibilityLabel==='술값 제외 추가 조건').onPress();
 assert.equal(changes.length,1);
 assert.deepEqual(clean(changes[0].items[0].foreignShares),value.items[0].foreignShares);
 assert.deepEqual(clean(changes[0].items[1].people),people.map(person=>person.id));
 const equal=draft();equal.items[0]={...equal.items[0],mode:'equal',amount:'13501'};
 const rendered=editor(equal);
 nodes(rendered.tree,'Segments')[0].onChange('direct');
 assert.ok(Object.keys(rendered.changes.at(-1).items[0].foreignShares).length===3);
 assert.equal(rendered.changes.at(-1).items[1].foreignAmount,'2');
});

test('실제 지출 화면은 저장된 해외 술값을 통화 입력으로 열고 동일한 원화 부담액으로 저장한다',async()=>{
 const expense=normalizeExpense(foreignAlcoholDraft(draft(),paid,people.map(p=>p.id)));
 const event={id:'trip',type:'여행',start:'2026-12-01',end:'2026-12-03',people,expenses:[expense],payments:[],travelCurrency:'USD'};
 const hook=hooks(),writes=[];
 const {__form:Form}=load('../src/pages/expense/ExpenseScreen.js',hook.react,{
  'react-native':{Text:'Text'},'expo-router':{Stack:{Screen:'StackScreen'},useRouter:()=>({}),usePreventRemove:()=>{}},
  '../../shared/components/ui/BackButton':'BackButton','../../shared/components/ui/ConfirmationProvider':'ConfirmationProvider','../../shared/components/form-ui':{Action:'Action'},
  '../../features/expense/components/expense-ui':{ExpenseEditor:'ExpenseEditor',expensePreview:value=>({expense:normalizeExpense(value),shares:{}})},
  '../../shared/components/feedback':{Banner:'Banner'},'../../features/expense/components/TravelExpenseCurrency':'TravelExpenseCurrency',
  '../../features/account/hooks/AccountProvider':{useAccount:()=>({commitEvent:async(_id,_ignored,change)=>writes.push(change(event)),setToast:()=>{}})},
  '../../features/account/components/Screen':'Screen','../../shared/components/workspace-ui':{s:{}},
  '../../shared/utils/workspace':{today:()=> '2026-12-06',uid:()=> 'generated',validDate:()=>true,won:String},
 },'\nexports.__form=ExpenseForm;');
 hook.reset();const tree=Form({event,expense,onSaved:()=>{}}),props=nodes(tree,'ExpenseEditor')[0];
 assert.equal(props.draft.items[1].foreignAmount,'2.00');
 assert.equal(props.currency,'USD');assert.equal(props.preview.expense.items[1].foreignMinorAmount,200);
 nodes(tree,'Screen')[0].footer.props.onPress();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(writes.length,1);
 assert.deepEqual(clean(writes[0].expenses[0].items),clean(expense.items));
 props.setDraft({...props.draft,items:[{...props.draft.items[0],foreignShares:{a:'4',b:'3',c:'2'}},{...props.draft.items[1],foreignAmount:'1'}]});
 hook.reset();const changed=Form({event,expense,onSaved:()=>{}}),edited=nodes(changed,'ExpenseEditor')[0];
 assert.equal(edited.preview.expense.items[1].foreignMinorAmount,100);
 nodes(changed,'Screen')[0].footer.props.onPress();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(writes.length,2);assert.equal(writes[1].expenses[0].amount,13501);
 assert.equal(writes[1].expenses[0].items[1].amount,1350);
 assert.deepEqual(clean(writes[1].expenses[0].items[0].foreignShares),{a:400,b:300,c:200});
});

test('메뉴별 계산은 메뉴명·가격·계산 멤버를 수정하고 메뉴를 추가·삭제한다',()=>{
 const value={id:'menu',name:'저녁',payer:'a',category:'meal',amount:'10001',splitMode:'menus',items:[
  {id:'one',name:'찌개',mode:'equal',amount:'10001',people:['a','b'],shares:{}}
 ]};
 const {tree,changes}=editor(value,'KRW');
 assert.equal(nodes(tree,'Segments')[0].value,'menus');
 assert.ok(nodes(tree,'Segments')[0].options.some(option=>option.label==='메뉴별 계산'));
 assert.ok(!nodes(tree,'Input').some(input=>input.label.includes('부담액')));
 nodes(tree,'Input').find(input=>input.label==='메뉴명').onChangeText('김치찌개');
 assert.equal(changes.at(-1).items[0].name,'김치찌개');
 nodes(tree,'Input').find(input=>input.label==='가격 (원)').onChangeText('12000');
 assert.equal(changes.at(-1).items[0].amount,'12000');
 nodes(tree,'People')[0].onPress('c');assert.deepEqual(clean(changes.at(-1).items[0].people),['a','b','c']);
 nodes(tree,'Action').find(button=>button.children.includes('메뉴 추가')).onPress();
 const added=changes.at(-1);assert.equal(added.items.length,2);assert.equal(added.items[1].mode,'equal');
 assert.deepEqual(clean(added.items[1].people),[]);
 const second=editor(added,'KRW');
 nodes(second.tree,'Text').find(button=>button.accessibilityLabel==='메뉴 2 삭제').onPress();
 assert.equal(second.changes.at(-1).items.length,1);
 const equal={...value,splitMode:undefined};
 const switched=editor(equal,'KRW');nodes(switched.tree,'Segments')[0].onChange('menus');
 assert.equal(switched.changes.at(-1).splitMode,'menus');
});

test('메뉴별 계산에서 균등·비율 버튼은 확인 전 입력을 보존하고 확인 후 선택한 방식으로 전환한다',async()=>{
 const {createConfirmationStore}=require('../src/shared/utils/confirmation-store');
 const value={id:'menu',name:'저녁',payer:'a',category:'meal',amount:'12000',splitMode:'menus',items:[
  {id:'one',name:'식사',mode:'equal',amount:'8000',people:['a','b'],shares:{}},
  {id:'two',name:'음료',mode:'equal',amount:'4000',people:['b','c'],shares:{}}
 ]};
 for(const mode of ['equal','ratio']){
  const store=createConfirmationStore(),view=editor(value,'KRW',{},store.request),segments=nodes(view.tree,'Segments')[0];
  segments.onChange(mode);assert.equal(view.changes.length,0);
  store.cancel();assert.equal(view.changes.length,0);
  segments.onChange(mode);await store.accept();
  assert.equal(view.changes.length,1);const changed=view.changes[0];
  assert.equal(changed.splitMode,undefined);assert.equal(changed.items.length,1);assert.equal(changed.items[0].mode,mode);
  assert.deepEqual(clean(changed.items[0].people),['a','b','c']);assert.equal(changed.items[0].amount,'12000');
  assert.equal(changed.items[0].name,'');
  if(mode==='ratio')assert.deepEqual(clean(changed.items[0].ratios),{a:'33.34',b:'33.33',c:'33.33'});
 }
});

test('외화 메뉴는 통화별 키보드로 가격을 입력하고 술값 조건을 꺼도 입력을 보존한다',()=>{
 const value={...draft(),splitMode:'menus',items:[
  {id:'one',name:'찌개',mode:'equal',amount:'10801',foreignAmount:'8.00',people:['a','b','c'],shares:{}},draft().items[1]
 ]};
 const {tree,changes}=editor(value,'USD',{expense:{items:value.items}});
 const price=nodes(tree,'Input').find(input=>input.label==='가격 (USD)');
 assert.equal(price.inputMode,'decimal');price.onChangeText('7.25');assert.equal(changes.at(-1).items[0].foreignAmount,'7.25');
 nodes(tree,'TouchableOpacity').find(button=>button.accessibilityLabel==='술값 제외 추가 조건').onPress();
 assert.equal(changes.at(-1).items[0].foreignAmount,'8.00');
 assert.equal(nodes(editor(value,'JPY').tree,'Input').find(input=>input.label==='가격 (JPY)').inputMode,'numeric');
});

test('메뉴별 지출을 다시 열고 저장해도 메뉴와 멤버·가격·부담액을 유지한다',async()=>{
 const {foreignMenuDraft}=require('../src/features/expense/utils/travel-expenses');
 for(const currency of ['KRW','USD']){
  const source={id:'menu',name:'저녁',date:'2026-12-02',payer:'a',category:'meal',splitMode:'menus',amount:'10001',items:[
   {id:'one',name:'찌개',mode:'equal',amount:'6001',foreignAmount:'6.01',people:['a','b'],shares:{}},
   {id:'two',name:'볶음밥',mode:'equal',amount:'4000',foreignAmount:'4.00',people:['b','c'],shares:{}}
  ]};
  const expense=normalizeExpense(currency==='USD'?foreignMenuDraft(source,{...paid,minorAmount:1001}):source);
  const event={id:'trip',type:currency==='USD'?'여행':'일반',start:'2026-12-01',end:'2026-12-03',people,expenses:[expense],payments:[],travelCurrency:currency};
  const hook=hooks(),writes=[];
  const {__form:Form}=load('../src/pages/expense/ExpenseScreen.js',hook.react,{
   'react-native':{Text:'Text'},'expo-router':{Stack:{Screen:'StackScreen'},useRouter:()=>({}),usePreventRemove:()=>{}},
   '../../shared/components/ui/BackButton':'BackButton','../../shared/components/ui/ConfirmationProvider':'ConfirmationProvider','../../shared/components/form-ui':{Action:'Action'},
   '../../features/expense/components/expense-ui':{ExpenseEditor:'ExpenseEditor',expensePreview:value=>({expense:normalizeExpense(value),shares:{}})},
   '../../shared/components/feedback':{Banner:'Banner'},'../../features/expense/components/TravelExpenseCurrency':'TravelExpenseCurrency',
   '../../features/account/hooks/AccountProvider':{useAccount:()=>({commitEvent:async(_id,_ignored,change)=>writes.push(change(event)),setToast:()=>{}})},
   '../../features/account/components/Screen':'Screen','../../shared/components/workspace-ui':{s:{}},
   '../../shared/utils/workspace':{today:()=> '2026-12-06',uid:()=> 'generated',validDate:()=>true,won:String},
  },'\nexports.__form=ExpenseForm;');
  hook.reset();const tree=Form({event,expense,onSaved:()=>{}}),props=nodes(tree,'ExpenseEditor')[0];
  assert.equal(props.draft.splitMode,'menus');assert.equal(props.draft.items[0].mode,'equal');
  if(currency==='USD')assert.equal(props.draft.items[0].foreignAmount,'6.01');
  nodes(tree,'Screen')[0].footer.props.onPress();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(writes.length,1);assert.deepEqual(clean(writes[0].expenses[0]),clean(expense));
 }
});

test('지출 상세는 결제·부담·메뉴별 금액을 사람별 행으로 표시하고 술값 제외도 설명한다',()=>{
 const {react}=hooks();
 const {ExpenseDetails}=load('../src/features/expense/components/expense-ui.js',react,{
  'react-native':{View:'View',Text:'Text',FlatList:'FlatList',TouchableOpacity:'TouchableOpacity',StyleSheet:{create:value=>value}},
  '../../../shared/theme/tokens':{colors:{},spacing:{},typography:{size:{}},layout:{},radius:{}},'../../../shared/theme/compat':{colors:{}},
  '../../../shared/components/feedback':{},'../../../shared/components/ui':{AmountText:'AmountText'},
  '../../../shared/components/form-ui':{styles:{}},'../../../shared/components/CalendarField':{},
  './CategoryPicker':'CategoryPicker','./RatioSplitFields':'RatioSplitFields','../../../shared/components/ui/InfoTip':'InfoTip',
  '../hooks/CategoryProvider':{useCategories:()=>({items:[]})},
 });
 const expense={id:'bill',name:'저녁',date:'2026-12-01',category:'drinks',payer:'a',amount:16001,alcoholSplit:true,items:[
  {id:'meal',name:'식사',mode:'equal',amount:10001,people:['a','b','c']},
  {id:'alcohol',name:'술값',mode:'equal',amount:6000,people:['a','b','c'],exempt:['c']}
 ]};
 const tree=ExpenseDetails({expense,event:{people,readOnly:true}});
 const amounts=nodes(tree,'AmountText').map(value=>value.value);
 assert.deepEqual(amounts,[16001,6334,6334,3333,10001,3334,3334,3333,6000,3000,3000,0]);
 const texts=nodes(tree,'Text').flatMap(value=>value.children.flat(Infinity)).filter(value=>typeof value==='string');
 assert.ok(texts.includes('부담'));assert.ok(texts.includes('술값 제외'));
 assert.ok(!texts.some(value=>value.startsWith('부담:')||value.includes('가람 6,334')));
 const sponsored=ExpenseDetails({expense:{...expense,sponsored:true},event:{people,readOnly:true}});
 assert.deepEqual(nodes(sponsored,'AmountText').map(value=>value.value),[16001,16001]);
});
