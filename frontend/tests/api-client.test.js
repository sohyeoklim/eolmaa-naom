const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');

function client(fetch,{apiUrl='http://192.168.1.20:8080',development=true}={}){
 const warnings=[],exports={};
 const source=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/shared/api/client.js'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const context={exports,process:{env:{EXPO_PUBLIC_API_URL:apiUrl}},__DEV__:development,URL,AbortController,setTimeout,clearTimeout,fetch,console:{warn:(...args)=>warnings.push(args)},require:name=>{
  if(name==='react-native')return {Platform:{OS:'android'}};
  if(name==='../utils/api-address')return require('../src/shared/utils/api-address');
  throw Error('Unexpected dependency: '+name);
 }};
 vm.runInNewContext(source,context);
 return {call:exports.callAuthApi,warnings};
}

test('network failures expose a useful error and log no password, token, path or query',async()=>{
 const {call,warnings}=client(async()=>{throw new TypeError('sensitive native details');},{apiUrl:'https://user:private-password@api.example.test/private-path?secret=query-secret'});
 await assert.rejects(call('/api/auth/login',{email:'private@example.test',password:'form-password'},'private-token'),error=>error.code==='API_NETWORK_ERROR'&&error.message.includes('서버 연결'));
 assert.equal(warnings.length,1);assert.equal(warnings[0][1].server,'https://api.example.test');assert.equal(warnings[0][1].operation,'login');
 for(const secret of ['private-password','private-path','query-secret','private@example.test','form-password','private-token','sensitive native details'])assert.ok(!JSON.stringify(warnings).includes(secret));
});

test('timeouts remain distinguishable and release builds do not log diagnostics',async()=>{
 const failure=Object.assign(new Error('private details'),{name:'AbortError'});
 const {call,warnings}=client(async()=>{throw failure;},{apiUrl:'https://api.example.test',development:false});
 await assert.rejects(call('/api/auth/login',{}),error=>error.code==='API_TIMEOUT'&&error.message.includes('응답 시간이'));
 assert.equal(warnings.length,0);
});

test('HTTP login rejection preserves its status and does not become a network failure',async()=>{
 const {call,warnings}=client(async()=>({ok:false,status:401,json:async()=>({message:'이메일 또는 비밀번호가 올바르지 않습니다.'})}));
 await assert.rejects(call('/api/auth/login',{}),error=>error.status===401&&!error.code&&error.message.includes('이메일 또는 비밀번호'));
 assert.equal(warnings.length,0);
});

test('a non-JSON success response produces a specific response error without dumping its body',async()=>{
 const {call,warnings}=client(async()=>({ok:true,status:200,json:async()=>{throw new SyntaxError('private-response-body');}}));
 await assert.rejects(call('/api/auth/login',{}),error=>error.code==='API_RESPONSE_INVALID');
 assert.ok(!JSON.stringify(warnings).includes('private-response-body'));
});
