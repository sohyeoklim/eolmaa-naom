const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {all,text}=require('./component-harness.cjs');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function screen(initialPolicy){
 const slots=[];let cursor=0,effects=[],policy=initialPolicy;
 const react={Fragment:'Fragment',createElement:(type,props,...children)=>({type,props:{...props,children}}),
  useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],next=>{slots[i]=typeof next==='function'?next(slots[i]):next;}];},
  useEffect(effect,deps){const i=cursor++,old=slots[i];if(!old||deps.some((value,n)=>!Object.is(value,old.deps[n]))){slots[i]={deps};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=effect();});}}};
 const file=require.resolve('../src/features/user/components/SignupConsent.js'),exports={};
 const imports={'react-native':{Pressable:'Pressable',ScrollView:'ScrollView',Text:'Text',View:'View',StyleSheet:{create:v=>v}},'@expo/vector-icons/Ionicons':'Icon',
  '../../../shared/api/client':{callAuthApi:async()=>{if(policy instanceof Error)throw policy;return policy;}},'../../../shared/components/ui/Button':'Button','../../../shared/components/ui/Sheet':'Sheet',
  '../../../shared/theme/tokens':{colors:{},layout:{},radius:{},spacing:{},textStyles:{}}};
 const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInNewContext(source,{exports,Error,Date,require:name=>name==='react'?react:imports[name]??(()=>{throw Error(name);})()});
 let value;const onChange=next=>{value=next;};
 return {render(disabled=false){cursor=0;effects=[];const tree=exports.default({onChange,disabled});effects.forEach(run=>run());return tree;},value:()=>value,setPolicy:next=>{policy=next;}};
}
const documents=[{id:'terms',type:'terms',title:'서비스 이용약관',version:'2026-12-08',body:'실제 서비스 이용약관 본문',required:true,published:true,effectiveAt:'2026-12-08T00:00:00+09:00'},
 {id:'privacy',type:'privacy',title:'개인정보 처리방침',version:'2026-12-08',body:'실제 개인정보 처리방침 본문',required:true,published:true},
 {id:'optional',type:'optional_profile',title:'선택 정보',version:'v1',body:'선택 본문',required:false,published:true}];
function check(tree,label){
 function visit(node){if(!node||typeof node!=='object')return null;if(typeof node.type==='function'&&node.props.label===label)return node.props;for(const child of (node.props?.children||[]).flat(Infinity)){const found=visit(child);if(found)return found;}return null;}
 const result=visit(tree);assert.ok(result,label);return result;
}

test('필수 항목 모두 동의는 연령과 필수 문서만 선택하고 선택 정보 없이 가입 가능하다',async()=>{
 const h=screen({registrationReady:true,documents});h.render();await tick();let tree=h.render();
 assert.equal(h.value().ready,false);check(tree,'필수 항목 모두 동의').onPress();tree=h.render();
 assert.ok(!all(tree,'Button').some(button=>button.children.some(label=>/다시|게시 상태/.test(label))));
 assert.equal(h.value().ready,true);assert.equal(h.value().ageConfirmed,true);assert.equal(h.value().optionalAccepted,false);
 assert.equal(h.value().consents.find(d=>d.documentId==='optional').accepted,false);
 check(tree,'[필수] 만 14세 이상이에요').onPress();h.render();assert.equal(h.value().ready,false);
});

test('본문 보기는 가입 화면 안에서 정확한 버전의 문서를 열고 확인·동의 후 해당 항목만 선택한다',async()=>{
 const h=screen({registrationReady:true,documents});h.render();await tick();let tree=h.render();
 all(tree,'Pressable').find(button=>button.accessibilityLabel==='개인정보 처리방침 본문 보기').onPress();tree=h.render();
 assert.equal(all(tree,'Sheet')[0].visible,true);assert.match(text(tree),/실제 개인정보 처리방침 본문/);
 all(tree,'Button').find(button=>button.children.includes('내용을 확인하고 동의')).onPress();tree=h.render();
 assert.equal(all(tree,'Sheet')[0].visible,false);assert.equal(h.value().consents.find(d=>d.documentId==='privacy').accepted,true);assert.equal(h.value().ready,false);
});

test('게시 전에도 실제 본문을 읽을 수 있지만 동의·가입을 활성화하지 않는다',async()=>{
 const h=screen({registrationReady:false,documents:documents.slice(0,2).map(d=>({...d,published:false}))});h.render();await tick();let tree=h.render();
 assert.equal(check(tree,'필수 항목 모두 동의').disabled,true);
 all(tree,'Pressable').find(button=>button.accessibilityLabel==='서비스 이용약관 본문 보기').onPress();tree=h.render();
 assert.match(text(tree),/실제 서비스 이용약관 본문/);assert.match(text(tree),/게시 전 문서/);
 assert.ok(!all(tree,'Button').some(button=>button.children.includes('내용을 확인하고 동의')));assert.equal(h.value().ready,false);
});

test('불러오기 실패 때만 재시도하고 재조회한 최신 문서에 새로 동의하도록 한다',async()=>{
 const h=screen(Error('네트워크 오류'));h.render();await tick();let tree=h.render();assert.equal(h.value().ready,false);assert.match(text(tree),/네트워크 오류/);
 h.setPolicy({registrationReady:true,documents:documents.map(d=>({...d,version:'next'}))});
 all(tree,'Button').find(button=>button.children.includes('다시 불러오기')).onPress();
 h.render();await tick();let reloaded=h.render();assert.equal(h.value().ready,false);assert.ok(h.value().consents.every(d=>!d.accepted));
 assert.ok(!all(reloaded,'Button').some(button=>button.children.includes('다시 불러오기')));
 all(reloaded,'Pressable').find(button=>button.accessibilityLabel==='서비스 이용약관 본문 보기').onPress();assert.match(text(h.render()),/버전 next/);
 const empty=screen({registrationReady:true,documents:documents.map(d=>({...d,body:''}))});empty.render();await tick();assert.match(text(empty.render()),/약관 내용을 모두 불러오지 못했어요/);assert.ok(all(empty.render(),'Button').some(button=>button.children.includes('다시 불러오기')));assert.equal(empty.value().ready,false);
 const disabled=h.render(true);assert.equal(check(disabled,'필수 항목 모두 동의').disabled,true);
});
