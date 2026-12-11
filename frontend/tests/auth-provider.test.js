const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {SESSION_KEY:key}=require('../src/features/user/utils/auth-session-store');
const storage=()=>{const data=new Map();return {getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;return {promise:new Promise((a,b)=>{resolve=a;reject=b;}),resolve:value=>resolve(value),reject:error=>reject(error)};};
function provider(){
 const local=storage(),legacy=storage(),slots=[],effects=[],listeners={},toasts=[],fetches=[],calls=[];let cursor=0,fetchUser=async token=>({id:token}),request=async()=>null,logout=async()=>{};
 const react={createElement:(type,props,...children)=>({type,props:{...props,children}}),createContext:()=>({Provider:'Auth'}),useContext(){},
  useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});},useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],value=>{slots[i]=value;}];},
  useEffect(action){const i=cursor++;if(!(i in slots)){slots[i]=true;effects.push(action);}}};
 const toast=(...value)=>toasts.push(value);
 const imports={'react':react,'react-native':{Platform:{OS:'web'},AppState:{addEventListener:(_name,listener)=>{listeners.active=listener;return {remove(){}};}}},'expo-secure-store':{},
  '../../../shared/components/ui/ToastProvider':{useToast:()=>toast},'../../../shared/api/client':{API_URL:'https://api.example',callAuthApi:(...args)=>{calls.push(args);return request(...args);}},
  '../api/auth':{fetchCurrentUser:token=>{fetches.push(token);return fetchUser(token);},logoutAccount:token=>logout(token)},
  '../utils/auth-session-store':require('../src/features/user/utils/auth-session-store'),'../utils/auth-session-verification':require('../src/features/user/utils/auth-session-verification')};
 const exports={},file=require.resolve('../src/features/user/hooks/AuthProvider');
 const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInNewContext(source,{exports,localStorage:local,sessionStorage:legacy,addEventListener:(name,fn)=>{listeners[name]=fn;},removeEventListener(){},require:name=>{if(name in imports)return imports[name];throw Error(name);}});
 const render=()=>{cursor=0;return exports.AuthProvider({children:null}).props.value;};
 return {local,legacy,fetches,calls,toasts,render,mount(){render();effects.forEach(action=>action());},change(token){if(token)local.setItem(key,JSON.stringify({url:'https://api.example',token}));else local.removeItem(key);listeners.storage({key});},fetch:fn=>{fetchUser=fn;},request:fn=>{request=fn;},logout:fn=>{logout=fn;}};
}
test('실제 Provider가 기존 탭 세션을 이전하고 다른 탭의 로그아웃을 반영한다',async()=>{
 const h=provider();h.legacy.setItem(key,JSON.stringify({url:'https://api.example',token:'a'}));h.mount();await tick();
 assert.equal(h.render().session.user.id,'a');assert.equal(h.legacy.getItem(key),null);
 h.change(null);await tick();assert.equal(h.render().session,null);assert.equal(h.render().restoring,false);
});
test('다른 탭에서 계정을 바꾸면 이전 화면을 비우고 새 회원 검증 전에는 새 계정으로 취급하지 않는다',async()=>{
 const h=provider();h.mount();await tick();await h.render().acceptSession({accessToken:'a',user:{id:'a'}});
 const next=deferred();h.fetch(()=>next.promise);h.change('b');await tick();
 assert.equal(h.render().session,null);assert.equal(h.render().restoring,true);
 next.resolve({id:'b'});await tick();assert.equal(h.render().session.user.id,'b');assert.equal(h.render().restoring,false);
});
test('이전 계정 요청의 늦은 401은 새 로그인과 저장 토큰을 지우지 않는다',async()=>{
 const h=provider();h.mount();await tick();await h.render().acceptSession({accessToken:'a',user:{id:'a'}});
 const old=deferred();h.request(()=>old.promise);const running=h.render().requestAccount('/api/account-data').catch(error=>error);
 await h.render().acceptSession({accessToken:'b',user:{id:'b'}});old.reject(Object.assign(Error('expired'),{status:401}));await running;
 assert.equal(h.render().session.user.id,'b');assert.equal(JSON.parse(h.local.getItem(key)).token,'b');
});
test('로그아웃은 화면과 영구 저장소를 비우고 서버 세션도 종료한다',async()=>{
 const h=provider(),ended=[];h.logout(async token=>ended.push(token));h.mount();await tick();
 await h.render().acceptSession({accessToken:'a',user:{id:'a'}});await h.render().endSession();
 assert.equal(h.render().session,null);assert.equal(h.local.getItem(key),null);assert.deepEqual(ended,['a']);
});
