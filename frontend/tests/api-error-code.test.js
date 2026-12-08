const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {isAllowedApiAddress}=require('../src/shared/utils/api-address');
test('친구 API의 인증 필요 코드를 보존해 일반 권한 오류와 구분한다',async()=>{
  const file=require.resolve('../src/shared/api/client.js'),exports={};
  const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  let code='EMAIL_VERIFICATION_REQUIRED';
  vm.runInNewContext(source,{exports,Error,URL,AbortController,setTimeout,clearTimeout,process:{env:{EXPO_PUBLIC_API_URL:'https://example.test'}},
    fetch:async()=>({ok:false,status:403,json:async()=>({message:'이메일 인증을 완료해 주세요.',code})}),
    require(name){if(name==='react-native')return {Platform:{OS:'web'}};if(name==='../utils/api-address')return {isAllowedApiAddress};throw Error(name);}});
  await assert.rejects(exports.callAuthApi('/api/member-friends/requests',{},'fixture'),error=>error.code==='EMAIL_VERIFICATION_REQUIRED'&&error.status===403&&error.message==='이메일 인증을 완료해 주세요.');
  code=undefined;await assert.rejects(exports.callAuthApi('/api/member-friends/requests',{},'fixture'),error=>error.status===403&&error.code===undefined);
});
