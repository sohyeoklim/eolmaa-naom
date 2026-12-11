const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const {all,text}=require('./component-harness.cjs');

function receiptView(props,receipt){
 const slots=[];let cursor=0,reads=0;
 const react={createElement:(type,props,...children)=>({type,props:{...props,children}}),
  useState(initial){const index=cursor++;if(!(index in slots))slots[index]=initial;return [slots[index],value=>{slots[index]=typeof value==='function'?value(slots[index]):value;}];}};
 const imports={'react-native':{View:'View',Text:'Text',Pressable:'Pressable',StyleSheet:{create:value=>value}},
  '@expo/vector-icons/Ionicons':'Icon',
  '../../../shared/theme/tokens':{colors:{},layout:{},radius:{},spacing:{},textStyles:{},typography:{size:{}}},
  '../../../shared/utils/won':{formatWonAmount:String},
  '../../../shared/utils/display-date':require('../src/shared/utils/display-date'),
  '../utils/settlement-receipt':{settlementReceipt(){reads++;return receipt||{owedRows:[],paidRows:[],sent:0n,received:0n,paid:0n,owed:0n,payable:0,receivable:0,transfers:[]};}}};
 const file=path.join(__dirname,'../src/features/settlement/components/PersonBreakdown.js'),exports={};
 const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInNewContext(source,{exports,require:name=>name==='react'?react:imports[name]});
 return {render(){cursor=0;return exports.PersonBreakdown(props);},reads:()=>reads};
}

test('중간·최종 정산의 본인·다른 멤버 계산서는 접힌 상태로 시작하고 눌러 펼치고 접는다',()=>{
 for(const closed of [false,true])for(const isSelf of [false,true]){
  const view=receiptView({event:{closed,people:[{id:'a',name:'가람'}]},personId:'a',isSelf});
  let tree=view.render();assert.equal(all(tree,'Pressable')[0].accessibilityState.expanded,false);
  assert.match(text(tree),/계산서 보기/);assert.equal(view.reads(),0);
  all(tree,'Pressable')[0].onPress();tree=view.render();
  assert.equal(all(tree,'Pressable')[0].accessibilityState.expanded,true);assert.match(text(tree),/계산서 접기/);assert.equal(view.reads(),1);
  all(tree,'Pressable')[0].onPress();tree=view.render();
  assert.equal(all(tree,'Pressable')[0].accessibilityState.expanded,false);assert.equal(view.reads(),1);
 }
});

test('19,333원을 이미 받은 계산서는 남은 정산을 0원으로 표시하고 기존 순잔액을 최종 결과로 반복하지 않는다',()=>{
 const {settlementReceipt}=require('../src/features/settlement/utils/settlement-receipt');
 const event={closed:true,settlementMethod:'net',people:[{id:'a',name:'가람'},{id:'b',name:'나래'}],
  expenses:[{id:'meal',name:'식사',amount:38666,payer:'a',date:'2026-12-09',items:[{amount:38666,people:['a','b']}]}],
  payments:[{id:'paid',from:'b',to:'a',amount:19333}]};
 const receipt=settlementReceipt(event,'a'),view=receiptView({event,personId:'a',isSelf:true},receipt);
 all(view.render(),'Pressable')[0].onPress();const tree=view.render();
 assert.equal(receipt.received,19333n);assert.equal(receipt.receivable,0);assert.equal(receipt.payable,0);
 assert.match(text(tree),/이미 받은 금액/);assert.match(text(tree),/현재 남은 정산금이 없어요/);
 assert.doesNotMatch(text(tree),/최종 결과|순잔액/);
 const money=[];function walk(node){if(!node||typeof node!=='object')return;if(node.type?.name==='Money')money.push(node.props);for(const child of (node.props?.children||[]).flat(Infinity))walk(child);}walk(tree);
 assert.deepEqual(money.filter(value=>value.large).map(value=>value.amount),[0,0]);
 assert.ok(money.every(value=>!value.signed));
});
