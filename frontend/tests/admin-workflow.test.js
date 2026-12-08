const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function component(path,imports){
 const values=[];let cursor=0;
 const react={Fragment:'Fragment',createElement:(type,props,...children)=>({type,props:{...props,children}}),
  useState(initial){const index=cursor++;if(!(index in values))values[index]=typeof initial==='function'?initial():initial;return [values[index],next=>{values[index]=typeof next==='function'?next(values[index]):next;}];},
  useRef(initial){const index=cursor++;if(!(index in values))values[index]={current:initial};return values[index];}};
 const exports={};const source=ts.transpileModule(fs.readFileSync(require.resolve(path),'utf8'),{fileName:path,compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInNewContext(source,{exports,require(name){if(name==='react')return react;if(name in imports)return imports[name];throw Error(`Unexpected import ${name}`);}});
 return (props,name='default')=>{cursor=0;return exports[name](props);};
}
function all(tree,type){if(!tree||typeof tree!=='object')return [];return [...(tree.type===type?[tree.props]:[]),...(tree.props?.children||[]).flat(Infinity).flatMap(child=>all(child,type))];}
function find(tree,type){return all(tree,type)[0];}
const styles={Button:'Button',Field:'Field',s:{}};
const forms=require('../src/features/admin/utils/admin-forms');

test('관리자 문의 답변은 저장 실패 때 유지되고 성공 응답 뒤에만 입력을 비운다',async()=>{
 let fail=true,calls=0;
 const render=component('../src/features/admin/components/AdminSupport.js',{
  'react-native':{Image:'Image',Text:'Text',View:'View'},'../../../shared/components/workspace-ui':styles,
  '../../../shared/components/service-ui':{Body:'Body',Row:'Row'},'../../../shared/utils/workspace':{confirm:(title,body,act)=>act()},
  './AdminFields':{LongField:'LongField'},'../utils/admin-forms':forms,
 });
 const props={kind:'tickets',rows:[{id:'ticket',title:'문의',status:'received'}],busy:false,requestAccount:async()=>({id:'ticket',title:'문의',body:'내용',status:'received',replies:[]}),guard:action=>action(),onDirty(){},
  mutate:async(path,body,message,onSaved)=>{calls++;if(fail)return false;onSaved({});return true;}};
 await find(render(props),'Row').onPress();
 find(render(props),'LongField').onChange('답변 내용');
 all(render(props),'Button').find(button=>button.children.includes('답변·처리 상태 저장')).onPress();
 assert.equal(find(render(props),'LongField').value,'답변 내용');assert.equal(calls,1);
 fail=false;all(render(props),'Button').find(button=>button.children.includes('답변·처리 상태 저장')).onPress();
 assert.equal(find(render(props),'LongField').value,'');assert.equal(calls,2);
});

test('관리자 화면은 미저장 변경이 있을 때 탭 전환을 확인하고 저장 실패 후에도 보호한다',async()=>{
 let confirmation,fail=true,requests=0;
 const data={versions:[]},state={data,loading:false,error:'',reload:async()=>data};
 const render=component('../src/features/admin/components/AdminWorkspace.js',{
  'react-native':{Text:'Text',View:'View'},'expo-router':{useNavigation:()=>({dispatch(){}}),usePreventRemove(){}},
  '../../user/hooks/AuthProvider':{useAuth:()=>({requestAccount:async()=>{requests++;if(fail)throw Error('offline');return {id:'saved'};}})},
  '../../account/hooks/AccountProvider':{useAccountRefreshBlock(){}},'../../user/hooks/useService':{useService:()=>state},
  '../../../shared/components/workspace-ui':styles,'../../../shared/components/service-ui':{Body:'Body',Result:'Result'},
  '../../../shared/components/ui/ToastProvider':{useToast:()=>()=>{}},'../../../shared/utils/workspace':{confirm:(title,body,act)=>{confirmation=act;}},
  './AdminFields':{Field:'Field'},'./AdminPublishing':{ArticleEditor:'ArticleEditor',LegalEditor:'LegalEditor'},'./AdminSupport':'AdminSupport','./AdminConfiguration':'AdminConfiguration','./AdminReadiness':'AdminReadiness','./AdminVersion':'AdminVersion','../utils/admin-forms':forms,
  '../../support/utils/test-feedback':require('../src/features/support/utils/test-feedback'),
 });
 const view=()=>render().props.children[0](data);
 find(view(),'ArticleEditor').onDirty();
 all(view(),'Button').find(button=>button.children.includes('문의')).onPress();
 assert.ok(confirmation);assert.ok(find(view(),'ArticleEditor'));
 const result=await find(view(),'ArticleEditor').mutate('/save',{},'저장');assert.equal(result,false);
 confirmation=null;all(view(),'Button').find(button=>button.children.includes('문의')).onPress();assert.ok(confirmation);
 confirmation();assert.equal(find(view(),'AdminSupport').kind,'tickets');assert.equal(requests,1);
 all(view(),'Button').find(button=>button.children.includes('사용자 테스트 의견')).onPress();
 assert.equal(find(view(),'Field').value,'[사용자 테스트]');
 all(view(),'Button').find(button=>button.children.includes('전체 문의')).onPress();
 assert.equal(find(view(),'Field').value,'');
 fail=false;assert.equal(await find(view(),'AdminSupport').mutate('/save',{},'저장'),true);
});
