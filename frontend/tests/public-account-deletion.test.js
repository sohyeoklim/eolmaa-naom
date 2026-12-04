const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').resolve(__dirname,'../../backend/src/main/resources/public-account-deletion.html'),'utf8');
const script=html.match(/<script nonce="__NONCE__">([\s\S]*?)<\/script>/)[1];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function setup(fetcher){
 const element=()=>({value:'',checked:false,hidden:false,textContent:'',disabled:false,children:[],replaceChildren(...nodes){this.children=nodes;},appendChild(child){this.children.push(child);},setAttribute(name,value){this[name]=value;}});
 const elements=new Map();const get=id=>{if(!elements.has(id)){const node=element();node.hidden=id==='delete';elements.set(id,node);}return elements.get(id);};
 const calls=[];vm.runInNewContext(script,{document:{getElementById:get,querySelectorAll:()=>['sign-in','submit','reload','logout'].map(get),createElement:element},window:{addEventListener(){}},AbortSignal,fetch:async(path,options)=>{calls.push({path,options});return fetcher(path,options);}});
 get('email').value='fixture@example.test';get('password').value='password1234';
 return {get,calls};
}
const ok=body=>({ok:true,status:200,json:async()=>body});
function standard(path){if(path==='/api/auth/login')return ok({accessToken:'test-session'});if(path==='/api/service/deletion')return ok({notice:'현재는 요청 접수 단계',deletes:['삭제 정책 확정 후 처리'],preserves:['공동 기록 유지'],ownedGroups:[],joinedGroups:0,request:[{status:'processing',resultMessage:'운영자의 처리 안내'}]});throw Error('Unexpected path');}
test('external deletion displays the real camelCase processing message after authentication',async()=>{
 const {get,calls}=setup(standard);get('login').onsubmit({preventDefault(){}});await tick();assert.equal(get('login').hidden,true);assert.equal(get('delete').hidden,false);assert.match(get('status').textContent,/운영자의 처리 안내/);assert.equal(get('password').value,'');assert.equal(calls[1].options.headers.Authorization,'Bearer test-session');
});
test('external deletion requires final confirmation and serializes repeated clicks',async()=>{
 let release;let posts=0;const {get,calls}=setup((path,options)=>{if(path==='/api/service/deletion'&&options.method==='POST'){posts++;return new Promise(resolve=>{release=()=>resolve(ok({id:'request-id',status:'received',message:'아직 계정은 삭제되지 않았어요.'}));});}return standard(path);});
 get('login').onsubmit({preventDefault(){}});await tick();get('submit').onclick();await tick();assert.equal(posts,0);assert.match(get('status').textContent,/최종 동의/);
 get('confirmed').checked=true;get('submit').onclick();get('submit').onclick();assert.equal(posts,1);release();await tick();assert.match(get('status').textContent,/아직 계정은 삭제되지/);assert.match(get('status').textContent,/received/);assert.equal(get('submit').hidden,true);assert.equal(get('delete').hidden,false);assert.equal(JSON.parse(calls.find(c=>c.path==='/api/service/deletion'&&c.options.method==='POST').options.body).confirmed,true);
});
test('external network errors release buttons for retry and never pretend success',async()=>{
 const {get}=setup(()=>{throw Error('연결 실패');});get('login').onsubmit({preventDefault(){}});await tick();assert.equal(get('login').hidden,false);assert.equal(get('delete').hidden,true);assert.equal(get('sign-in').disabled,false);assert.match(get('status').textContent,/연결 실패/);
});

test('external deletion requires a designated successor and posts the chosen membership ID',async()=>{
 const {get,calls}=setup((path,options)=>{
  if(path==='/api/service/deletion'&&options.method==='GET')return ok({notice:'총무 지정',deletes:[],preserves:[],archiveCount:1,joinedGroups:0,request:[],ownedGroups:[{id:'group',name:'여행',successors:[{memberId:'seat-b',nickname:'친구'}]}]});
  if(path==='/api/service/deletion'&&options.method==='POST')return ok({id:'finished',status:'completed',message:'회원 탈퇴가 완료됐어요.'});
  return standard(path);
 });
 get('login').onsubmit({preventDefault(){}});await tick();get('confirmed').checked=true;get('submit').onclick();await tick();
 assert.equal(calls.filter(c=>c.options.method==='POST'&&c.path==='/api/service/deletion').length,0);assert.match(get('status').textContent,/다음 총무/);
 const select=get('successors').children[0].children[0];assert.equal(select.children[1].value,'seat-b');select.value='seat-b';select.onchange();assert.equal(get('confirmed').checked,false);
 get('confirmed').checked=true;get('submit').onclick();await tick();
 const payload=JSON.parse(calls.find(c=>c.path==='/api/service/deletion'&&c.options.method==='POST').options.body);
 assert.deepEqual(payload.successors,{group:'seat-b'});assert.equal(payload.password,'password1234');assert.equal(get('delete').hidden,true);assert.match(get('status').textContent,/탈퇴가 완료/);
 get('logout').onclick();await tick();assert.equal(calls.some(c=>c.path==='/api/auth/logout'),false);
});

test('external conflict keeps credentials for retry and reload clears stale successor confirmation',async()=>{
 let attempts=0;const {get,calls}=setup((path,options)=>{
  if(path==='/api/service/deletion'&&options.method==='POST'){attempts++;return attempts===1?{ok:false,status:409,json:async()=>({message:'모임 멤버가 바뀌었어요.'})}:ok({id:'finished',status:'completed',message:'탈퇴 완료'});}
  return standard(path);
 });
 get('login').onsubmit({preventDefault(){}});await tick();get('confirmed').checked=true;get('submit').onclick();await tick();assert.match(get('status').textContent,/멤버가 바뀌/);assert.equal(get('delete').hidden,false);assert.equal(get('submit').disabled,false);
 get('reload').onclick();await tick();assert.equal(get('confirmed').checked,false);get('confirmed').checked=true;get('submit').onclick();await tick();
 assert.equal(attempts,2);assert.equal(get('delete').hidden,true);assert.equal(JSON.parse(calls.filter(c=>c.path==='/api/service/deletion'&&c.options.method==='POST')[1].options.body).password,'password1234');
});
