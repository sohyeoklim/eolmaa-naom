const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {feedbackTicket,TEST_FEEDBACK_PREFIX}=require('../src/features/support/utils/test-feedback');
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};

function load(file,imports,globals={}){
  const exports={},source=ts.transpileModule(fs.readFileSync(require.resolve(file),'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  vm.runInNewContext(source,{exports,Error,Date,Math,...globals,require(name){if(name in imports)return imports[name];throw Error('Unexpected import: '+name);}});return exports;
}
function harness(request,token='account-a'){
  const values=[],cleanups=[];let cursor=0,writes=0;
  const react={useRef(initial){const i=cursor++;return values[i]??(values[i]={current:initial});},
    useState(initial){const i=cursor++;if(!(i in values))values[i]=initial;return [values[i],next=>{writes++;values[i]=typeof next==='function'?next(values[i]):next;}];},
    useEffect(effect){const i=cursor++;if(!(i in values)){values[i]=true;cleanups.push(effect());}}};
  const api=load('../src/features/support/api/test-feedback.ts',{'../utils/test-feedback':{feedbackTicket}});
  const hook=load('../src/features/support/hooks/useTestFeedback.ts',{react,'../api/test-feedback':api,'../utils/test-feedback':{feedbackTicket}});
  return {render(){cursor=0;return hook.useTestFeedback(request,token);},unmount(){for(const cleanup of cleanups)cleanup?.();},writes:()=>writes};
}

test('사용자 테스트 의견은 기존 문의 계약을 사용하고 본문은 그대로, 제목만 구분해서 접수한다',()=>{
  const body='첫 번째 의견\n두 번째 줄',payload=feedbackTicket(`  ${body}  `,'request');
  assert.equal(payload.body,body);assert.equal(payload.type,'improvement');assert.equal(payload.title,`${TEST_FEEDBACK_PREFIX} 첫 번째 의견`);
  assert.equal(payload.contact,null);assert.equal(payload.appVersion,null);assert.equal(payload.osName,null);assert.deepEqual(payload.images,[]);
  assert.ok(feedbackTicket('가'.repeat(5000),'request').title.length<=160);
  assert.throws(()=>feedbackTicket(' \n ',''),/의견을 입력/);assert.throws(()=>feedbackTicket('가'.repeat(5001),''),/5,000자/);
});

test('공백 의견과 비로그인 전송은 API를 호출하지 않는다',async()=>{
  let calls=0;const request=async()=>{calls++;return {id:'ticket'};};
  const blank=harness(request);assert.equal(await blank.render().submit(),false);assert.match(blank.render().error,/의견을 입력/);
  const loggedOut=harness(request,'');loggedOut.render().changeBody('의견');assert.equal(await loggedOut.render().submit(),false);assert.match(loggedOut.render().error,/로그인/);
  assert.equal(calls,0);blank.unmount();loggedOut.unmount();
});

test('중복 전송을 막고 실패 후 원문과 요청 번호를 유지하며 성공 응답 뒤에만 입력을 비운다',async()=>{
  const waiting=deferred(),calls=[];let first=true;
  const h=harness(async(path,body,token)=>{calls.push({path,body,token});if(first){first=false;return waiting.promise;}return {id:'ticket'};});
  h.render().changeBody('테스트 의견');const state=h.render(),running=state.submit();
  assert.equal(h.render().busy,true);assert.equal(await state.submit(),false);assert.equal(calls.length,1);
  h.render().changeBody('전송 중 변경');assert.equal(h.render().body,'테스트 의견');
  waiting.reject(Error('연결 오류'));assert.equal(await running,false);assert.equal(h.render().body,'테스트 의견');assert.equal(h.render().error,'연결 오류');
  assert.equal(await h.render().submit(),true);assert.equal(calls[0].path,'/api/service/tickets');assert.equal(calls[0].token,'account-a');
  assert.equal(calls[0].body.requestId,calls[1].body.requestId);assert.equal(h.render().body,'');assert.equal(h.render().busy,false);h.unmount();
});

test('실패 뒤 내용을 바꾸면 이전에 접수됐을 수 있는 의견과 다른 요청 번호로 전송한다',async()=>{
  const calls=[];const h=harness(async(path,body)=>{calls.push(body);throw Error('timeout');});
  h.render().changeBody('원래 의견');await h.render().submit();h.render().changeBody('수정한 의견');await h.render().submit();
  assert.notEqual(calls[0].requestId,calls[1].requestId);assert.equal(calls[1].body,'수정한 의견');h.unmount();
});

test('계정 전환으로 해제된 폼의 늦은 응답은 새 계정의 입력이나 완료 안내에 영향을 주지 않는다',async()=>{
  const waiting=deferred(),old=harness(()=>waiting.promise);old.render().changeBody('계정 A 의견');const running=old.render().submit();old.unmount();const writes=old.writes();
  const next=harness(async()=>({id:'next'}),'account-b');assert.equal(next.render().body,'');next.render().changeBody('계정 B 의견');
  waiting.resolve({id:'old'});assert.equal(await running,false);assert.equal(old.writes(),writes);assert.equal(next.render().body,'계정 B 의견');next.unmount();
});

test('사용자 테스트 설정을 끄면 전역 버튼을 숨기고 계정마다 폼을 새로 만든다',()=>{
  const auth={session:{token:'account-a'},restoring:false,requestAccount(){}};
  const react={createElement:(type,props)=>({type,props})},env={};
  const component=load('../src/features/support/components/UserTestFeedback.tsx',{
    react,'react-native':{StyleSheet:{create:v=>v}},'expo-router':{},'react-native-safe-area-context':{},
    '../../user/hooks/AuthProvider':{useAuth:()=>auth},'../hooks/useTestFeedback':{},'../utils/test-feedback':{TEST_FEEDBACK_LIMIT:5000},
    '../../../shared/components/ui/Button':{},'../../../shared/components/ui/Sheet':{},'../../../shared/components/ui/ToastProvider':{},
    '../../../shared/theme/tokens':{colors:{},layout:{},radius:{},spacing:{},textStyles:{}},
  },{process:{env}}).default;
  assert.equal(component().props.key,'account-a');auth.session={token:'account-b'};assert.equal(component().props.key,'account-b');
  auth.session=null;assert.equal(component().props.key,'guest');env.EXPO_PUBLIC_USER_TEST_FEEDBACK='false';assert.equal(component(),null);
});
