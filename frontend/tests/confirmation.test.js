const test=require('node:test'),assert=require('node:assert/strict');
const {createConfirmationStore}=require('../src/shared/utils/confirmation-store');
const deferred=()=>{let resolve;return {promise:new Promise(done=>{resolve=done;}),resolve:()=>resolve()};};
test('취소와 뒤로 가기는 작업을 실행하지 않고 닫으며 동시 요청은 중복 창을 만들지 않는다',async()=>{
 const store=createConfirmationStore();let state,calls=0;store.subscribe(value=>{state=value;});
 const first=store.request('삭제','설명',()=>calls++);assert.equal(state.title,'삭제');
 assert.equal(await store.request('중복','설명',()=>calls++),false);
 store.cancel();assert.equal(await first,false);assert.equal(calls,0);assert.equal(state,null);
});
test('확인 연타와 처리 중 취소를 막고 비동기 작업이 끝나면 닫는다',async()=>{
 const store=createConfirmationStore(),saving=deferred();let calls=0,state;store.subscribe(value=>{state=value;});
 const result=store.request('입금 확인','설명',()=>{calls++;return saving.promise;});
 const first=store.accept();await store.accept();store.cancel();assert.equal(calls,1);assert.equal(state.pending,true);
 saving.resolve();await first;assert.equal(await result,true);assert.equal(state,null);
});
test('저장 실패를 창에 표시하고 이미 실행한 작업을 재실행하지 않으며 계정 전환 시 폐기한다',async()=>{
 const store=createConfirmationStore();let calls=0,state;store.subscribe(value=>{state=value;});
 const result=store.request('저장','설명',()=>{calls++;throw Error('연결 오류');});
 await store.accept();assert.equal(await result,false);assert.equal(state.error,'연결 오류');
 await store.accept();assert.equal(calls,1);store.cancel();assert.equal(state,null);
 const stale=store.request('이전 계정 작업','설명',()=>calls++);store.reset();await store.accept();
 assert.equal(await stale,false);assert.equal(calls,1);
});
