const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {createRequire}=require('node:module');
const {all}=require('./component-harness.cjs');
const {normalizeExpense}=require('../src/features/expense/utils/expense-draft');
const {allocations}=require('../src/features/settlement/utils/settlement');
function form(expense){
 const slots=[],effects=[],writes=[],questions=[],toasts=[];let cursor=0;
 const people=[{id:'a',name:'가람'},{id:'b',name:'나래'}],event={id:'g',type:'모임',start:'2026-12-10',people,expenses:expense?[expense]:[],payments:[]};
 const react={createElement:(type,props,...children)=>({type,props:{...props,children}}),useMemo:fn=>fn(),
  useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});},useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},
  useEffect(fn,deps){const i=cursor++,old=slots[i];if(!old||deps.some((value,j)=>value!==old[j])){slots[i]=deps;effects.push(fn);}}};
 const imports={'react':react,'react-native':{Text:'Text'},'expo-router':{Stack:{Screen:'StackScreen'},useRouter:()=>({}),usePreventRemove(){}},
  '../../shared/components/ui/BackButton':'BackButton','../../shared/components/form-ui':{Action:'Action'},
  '../../features/expense/components/expense-ui':{ExpenseEditor:'ExpenseEditor',expensePreview:draft=>{try{const expense=normalizeExpense(draft);return {expense,shares:allocations(expense,people.map(p=>p.id))};}catch(error){return {error:error.message};}}},
  '../../shared/components/feedback':{Banner:'Banner'},'../../features/expense/components/TravelExpenseCurrency':'TravelExpenseCurrency',
  '../../features/account/hooks/AccountProvider':{useAccount:()=>({commitEvent:async(_id,_changed,change)=>writes.push(change(event)),setToast:(...value)=>toasts.push(value)})},
  '../../features/account/components/Screen':'Screen','../../shared/components/workspace-ui':{s:{}},'../../features/expense/api/travel-rates':{},
  '../../shared/utils/workspace':{today:()=>event.start,uid:()=> 'generated',validDate:()=>true,won:amount=>`${Number(amount).toLocaleString('ko-KR')}원`,confirm:(title,message,action)=>questions.push({title,message,action})}};
 const file=require.resolve('../src/pages/expense/ExpenseScreen.js'),exports={},nativeRequire=createRequire(file);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8')+'\nexports.Form=ExpenseForm;',{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInNewContext(code,{exports,require:name=>name in imports?imports[name]:nativeRequire(name),requestAnimationFrame:fn=>{fn();return 1;},cancelAnimationFrame(){}});
 const render=()=>{cursor=0;const tree=exports.Form({event,expense,onSaved(){}});while(effects.length)effects.shift()();return tree;};
 return {render,writes,questions,toasts,editor:tree=>all(tree,'ExpenseEditor')[0],save:tree=>all(tree,'Screen')[0].footer.props.onPress()};
}
test('빈 지출 저장은 첫 금액 오류를 안내하고 금액 입력에 포커스·스크롤을 보낸다',()=>{
 const h=form();let tree=h.render();const fields=h.editor(tree).fields.current;let focused=0,scrolled=0;
 fields.root={};fields.amount={measureLayout(_root,success){scrolled++;success(0,0);}};fields.amountInput={focus(){focused++;}};
 h.save(tree);tree=h.render();assert.equal(h.editor(tree).issue.field,'amount');
 assert.match(h.toasts.at(-1)[0],/총 결제 금액/);assert.equal(focused,1);assert.equal(scrolled,1);assert.equal(h.writes.length,0);
});
test('1,000만 원 이상은 확인 전 저장하지 않고 확인한 정확한 금액을 저장한다',async()=>{
 for(const amount of [9999999,10000000]){
  const expense={id:'e',date:'2026-12-10',name:'숙박',amount,payer:'a',category:'other',items:[{id:'i',mode:'equal',amount,people:['a','b']}]};
  const h=form(expense),tree=h.render();h.save(tree);await new Promise(done=>setImmediate(done));
  if(amount<10000000){assert.equal(h.questions.length,0);assert.equal(h.writes.length,1);}
  else{assert.equal(h.writes.length,0);assert.equal(h.questions.length,1);assert.match(h.questions[0].message,/10,000,000원/);await h.questions[0].action();assert.equal(h.writes.length,1);assert.equal(h.writes[0].expenses[0].amount,amount);}
 }
});
