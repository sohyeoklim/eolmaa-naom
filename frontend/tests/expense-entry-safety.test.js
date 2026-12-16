const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {createRequire}=require('node:module');
const {all}=require('./component-harness.cjs');
const {normalizeExpense}=require('../src/features/expense/utils/expense-draft');
const {allocations}=require('../src/features/settlement/utils/settlement');
const {createConfirmationStore}=require('../src/shared/utils/confirmation-store');
function form(expense,{save=async()=>{}}={}){
 const slots=[],effects=[],writes=[],questions=[],toasts=[],rootQuestions=[];let cursor=0,confirmation,preventRemove,saved=0;
 const people=[{id:'a',name:'가람'},{id:'b',name:'나래'}],event={id:'g',type:'모임',start:'2026-12-10',people,expenses:expense?[expense]:[],payments:[]};
 const react={createElement:(type,props,...children)=>({type,props:{...props,children}}),useMemo:fn=>fn(),
  useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});},useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},
  useEffect(fn,deps){const i=cursor++,old=slots[i];if(!old||deps.some((value,j)=>value!==old[j])){slots[i]=deps;effects.push(fn);}}};
 const imports={'react':react,'react-native':{Text:'Text'},'expo-router':{Stack:{Screen:'StackScreen'},useRouter:()=>({canGoBack:()=>true,back(){preventRemove?.callback({repeat:()=>{saved++;}});}}),usePreventRemove(enabled,callback){preventRemove={enabled,callback};}},
  '../../shared/components/ui/BackButton':'BackButton','../../shared/components/form-ui':{Action:'Action'},
  '../../shared/components/ui/ConfirmationProvider':'ConfirmationProvider',
  '../../shared/utils/confirmation-store':{createConfirmationStore(){
   confirmation=createConfirmationStore();let lastId;
   confirmation.subscribe(request=>{if(request&&request.id!==lastId){lastId=request.id;questions.push({...request,action:()=>confirmation.accept()});}});
   return confirmation;
  }},
  '../../features/expense/components/expense-ui':{ExpenseEditor:'ExpenseEditor',expensePreview:draft=>{try{const expense=normalizeExpense(draft);return {expense,shares:allocations(expense,people.map(p=>p.id))};}catch(error){return {error:error.message};}}},
  '../../shared/components/feedback':{Banner:'Banner'},'../../features/expense/components/TravelExpenseCurrency':'TravelExpenseCurrency',
  '../../features/account/hooks/AccountProvider':{useAccount:()=>({commitEvent:async(_id,_changed,change)=>{const next=change(event);await save();writes.push(next);},setToast:(...value)=>toasts.push(value)})},
  '../../features/account/components/Screen':'Screen','../../shared/components/workspace-ui':{s:{}},'../../features/expense/api/travel-rates':{},
  '../../shared/utils/workspace':{today:()=>event.start,uid:()=> 'generated',validDate:()=>true,won:amount=>`${Number(amount).toLocaleString('ko-KR')}원`,confirm:(...args)=>rootQuestions.push(args)}};
 const file=require.resolve('../src/pages/expense/ExpenseScreen.js'),exports={},nativeRequire=createRequire(file);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8')+'\nexports.Form=ExpenseForm;',{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInNewContext(code,{exports,require:name=>name in imports?imports[name]:nativeRequire(name),requestAnimationFrame:fn=>{fn();return 1;},cancelAnimationFrame(){}});
 const render=()=>{cursor=0;const tree=exports.Form({event,expense,onSaved(){saved++;}});while(effects.length)effects.shift()();return tree;};
 return {render,writes,questions,toasts,rootQuestions,confirmation:()=>confirmation,guard:()=>preventRemove,saved:()=>saved,editor:tree=>all(tree,'ExpenseEditor')[0],save:tree=>all(tree,'Screen')[0].footer.props.onPress()};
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

test('변경한 지출에서 뒤로 가기를 취소하면 머무르고 확인하면 원래 이동을 한 번 실행한다',async()=>{
 const h=form();let tree=h.render();assert.equal(h.guard().enabled,false);
 const host=all(tree,'ConfirmationProvider')[0];assert.equal(host.store,h.confirmation());
 const editor=h.editor(tree);editor.setDraft({...editor.draft,splitMode:'menus'});tree=h.render();assert.equal(h.guard().enabled,true);
 assert.equal(all(tree,'ConfirmationProvider')[0].store,host.store);
 const back=all(tree,'StackScreen')[0].options.headerLeft().props.onPress;
 back();h.confirmation().cancel();assert.equal(h.saved(),0);assert.equal(h.guard().enabled,true);
 back();await h.confirmation().accept();tree=h.render();assert.equal(h.saved(),1);assert.equal(h.guard().enabled,false);
 assert.equal(h.rootQuestions.length,0);
});

const savedExpense=()=>({id:'e',date:'2026-12-10',name:'식사',amount:12000,payer:'a',category:'meal',items:[{id:'i',mode:'equal',amount:12000,people:['a','b']}]});

test('앱 지출 삭제는 취소 시 보존하고 확인 후 저장이 끝나야 닫으며 연타로 중복 삭제하지 않는다',async()=>{
 let release;const saving=new Promise(resolve=>{release=resolve;}),h=form(savedExpense(),{save:()=>saving});
 let tree=h.render();const remove=h.editor(tree).onDelete;
 remove();h.confirmation().cancel();assert.equal(h.writes.length,0);assert.equal(h.saved(),0);
 remove();const pending=h.confirmation().accept();await h.confirmation().accept();tree=h.render();
 assert.equal(h.writes.length,0);assert.equal(h.saved(),0);assert.equal(h.guard().enabled,true);
 assert.equal(all(tree,'Screen')[0].footer.props.busy,true);
 let state;const unsubscribe=h.confirmation().subscribe(value=>{state=value;});assert.equal(state.pending,true);
 release();await pending;tree=h.render();assert.equal(h.writes.length,1);assert.equal(h.writes[0].expenses.length,0);assert.equal(h.saved(),1);assert.equal(h.guard().enabled,false);assert.equal(state,null);
 assert.equal(h.rootQuestions.length,0);unsubscribe();
});

test('지출 삭제 저장 실패 시 이동하지 않고 오류를 알리며 다시 삭제할 수 있다',async()=>{
 let failed=true;const h=form(savedExpense(),{save:async()=>{if(failed)throw Error('연결 오류');}});
 h.editor(h.render()).onDelete();await h.confirmation().accept();
 assert.equal(h.writes.length,0);assert.equal(h.saved(),0);assert.equal(h.toasts.at(-1)[0],'연결 오류');
 failed=false;h.editor(h.render()).onDelete();await h.confirmation().accept();
 assert.equal(h.writes.length,1);assert.equal(h.writes[0].expenses.length,0);assert.equal(h.saved(),1);
});
