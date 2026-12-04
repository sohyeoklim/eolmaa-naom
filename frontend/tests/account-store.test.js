const test=require('node:test');
const assert=require('node:assert/strict');
const {createAccountStore,emptyData}=require('../src/features/account/utils/account-store');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const record=name=>({friends:[{id:name,name}],groups:[],events:[]});
const turn=()=>new Promise(resolve=>setImmediate(resolve));

test('계정 A의 늦은 읽기 응답은 종료 후 화면에 반영되지 않는다',async()=>{
  const response=deferred(),seen=[];
  const store=createAccountStore({request:()=>response.promise,onData:value=>seen.push(value),onError:()=>{},onSaving:()=>{}});
  const loading=store.load();await Promise.resolve();store.dispose();response.resolve({revision:1,data:record('A')});
  await assert.rejects(loading);assert.deepEqual(seen,[]);
});
test('로그아웃 후 대기 중인 계정 A 쓰기는 전송되지 않고 계정 B는 독립적이다',async()=>{
  const first=deferred(),aRequests=[],bRequests=[];
  const a=createAccountStore({request:body=>{aRequests.push(body);return body?first.promise:Promise.resolve({revision:0,data:emptyData()});},onData:()=>{},onError:()=>{},onSaving:()=>{}});
  await a.load();a.update(record('A1'));await Promise.resolve();a.update(record('A2'));a.dispose();
  const b=createAccountStore({request:async body=>{bRequests.push(body);return {revision:body?1:0,data:emptyData()};},onData:()=>{},onError:()=>{},onSaving:()=>{}});
  await b.load();b.update(record('B'));await b.flush();first.resolve({revision:1});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(aRequests.filter(Boolean).length,1);assert.equal(bRequests.filter(Boolean).length,1);
  assert.equal(bRequests.find(Boolean).data.friends[0].name,'B');
});
test('다른 기기의 버전 충돌을 자동 덮어쓰지 않는다',async()=>{
  let writes=0;const errors=[];
  const store=createAccountStore({request:async body=>{if(!body)return{revision:0,data:emptyData()};writes++;throw Object.assign(Error('conflict'),{status:409});},onData:()=>{},onError:e=>errors.push(e),onSaving:()=>{}});
  await store.load();store.update(record('A'));await assert.rejects(store.flush());store.update(record('A2'));await assert.rejects(store.flush());await assert.rejects(store.retry());
  assert.equal(writes,1);assert.equal(errors.at(-1).status,409);
});

test('다른 기기와 재로그인 세션은 별도 백업 없이 같은 서버 기록을 불러온다',async()=>{
  let serverData=emptyData(),revision=0;
  const request=async body=>{
    if(body){assert.equal(body.expectedRevision,revision);serverData=JSON.parse(JSON.stringify(body.data));return{revision:++revision};}
    return{revision,data:JSON.parse(JSON.stringify(serverData))};
  };
  const device=()=>{let data;const store=createAccountStore({request,onData:value=>{data=value;},onError:()=>{},onSaving:()=>{}});return{store,read:()=>data};};
  const first=device();await first.store.load();
  const saved={friends:[{id:'a',name:'민수'}],groups:[],events:[{id:'group',name:'저녁 모임',people:[{id:'a'}],expenses:[{id:'meal',amount:30000}],payments:[]}]};
  first.store.update(saved);await first.store.flush();
  const second=device();await second.store.load();assert.deepEqual(second.read(),saved);
  first.store.dispose();assert.deepEqual(second.read(),saved);
  const relogin=device();await relogin.store.load();assert.deepEqual(relogin.read(),saved);
  second.store.dispose();relogin.store.dispose();assert.deepEqual(serverData,saved);
});

test('정산 확정은 대기 중인 저장 이후에 전송하며 서버가 승인한 뒤에만 화면에 반영한다', async () => {
  const first = deferred(), finalized = deferred(), writes = [], seen = [];
  const original = { ...emptyData(), events: [{ id: 'group', closed: true, payments: [] }] };
  const store = createAccountStore({
    request: body => {
      if (!body) return Promise.resolve({ revision: 1, data: original });
      writes.push(body);
      return writes.length === 1 ? first.promise : finalized.promise;
    },
    onData: value => seen.push(value), onError: () => {}, onSaving: () => {},
  });
  await store.load();
  store.update({ ...original, events: [{ ...original.events[0], payments: [{ id: 'payment' }] }] });
  const commit = store.commit(data => ({ ...data, events: data.events.map(event => ({ ...event, settlementFinalized: true })) }));
  assert.equal(store.update(original), false);
  first.resolve({ revision: 2 });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(writes[1].expectedRevision, 2);
  assert.equal(writes[1].data.events[0].payments.length, 1);
  assert.equal(seen.at(-1).events[0].settlementFinalized, undefined);
  finalized.resolve({ revision: 3 });
  await commit;
  assert.equal(seen.at(-1).events[0].settlementFinalized, true);
});

test('입금 확인 저장 실패는 기존 송금 행을 유지하고 같은 버전으로 다시 시도할 수 있다', async () => {
  const initial = { ...emptyData(), events: [{ id: 'g', payments: [] }] };
  const seen = [], revisions = [];
  const store = createAccountStore({
    request: async body => {
      if (!body) return { revision: 5, data: initial };
      revisions.push(body.expectedRevision);
      if (revisions.length === 1) throw Error('offline');
      return { revision: 6 };
    },
    onData: value => seen.push(value), onError: () => {}, onSaving: () => {},
  });
  const save = data => ({ ...data, events: [{ ...data.events[0], payments: [{ id: 'p1' }] }] });
  await store.load();
  await assert.rejects(store.commit(save), /offline/);
  assert.deepEqual(seen, [initial]);
  await store.commit(save);
  assert.deepEqual(revisions, [5, 5]);
  assert.deepEqual(seen.at(-1).events[0].payments, [{ id: 'p1' }]);
});

test('다른 기기의 저장을 새로고침하고 다음 수정에 최신 버전을 사용한다',async()=>{
  let server=record('처음'),revision=1,view;
  const writes=[];
  const store=createAccountStore({request:async body=>{
    if(!body)return{revision,data:structuredClone(server)};
    writes.push(body.expectedRevision);assert.equal(body.expectedRevision,revision);
    server=body.data;return{revision:++revision};
  },onData:value=>view=value,onError:()=>{},onSaving:()=>{}});
  await store.load();server=record('다른 휴대폰');revision=2;
  assert.equal(await store.refresh(),true);assert.equal(view.friends[0].name,'다른 휴대폰');
  await store.commit(data=>({...data,groups:[{id:'g'}]}));
  assert.deepEqual(writes,[2]);assert.equal(view.friends[0].name,'다른 휴대폰');
});

test('새로고침 조회 실패는 마지막 기록을 유지하고 재시도할 수 있다',async()=>{
  let reads=0,view;const original=record('기존');
  const store=createAccountStore({request:async()=>{
    if(++reads===2)throw Error('offline');
    return{revision:reads===1?1:2,data:reads===1?original:record('최신')};
  },onData:value=>view=value,onError:()=>{},onSaving:()=>{}});
  await store.load();await assert.rejects(store.refresh(),/offline/);
  assert.deepEqual(view,original);assert.equal(await store.refresh(),true);
  assert.equal(view.friends[0].name,'최신');
});

test('동시 새로고침은 한 번만 조회하고 같은 버전은 화면을 다시 교체하지 않는다',async()=>{
  const response=deferred(),seen=[];let reads=0;
  const store=createAccountStore({request:()=>++reads===1?Promise.resolve({revision:1,data:record('기존')}):response.promise,
    onData:value=>seen.push(value),onError:()=>{},onSaving:()=>{}});
  await store.load();const first=store.refresh(),second=store.refresh();
  assert.equal(reads,2);response.resolve({revision:1,data:record('기존')});
  assert.deepEqual(await Promise.all([first,second]),[true,true]);assert.equal(seen.length,1);
});

test('저장 중이거나 미저장 오류가 남은 기록은 자동 갱신하지 않는다',async()=>{
  const response=deferred();let reads=0,view;
  const store=createAccountStore({request:body=>{
    if(body)return response.promise;
    reads++;return Promise.resolve({revision:1,data:record('기존')});
  },onData:value=>view=value,onError:()=>{},onSaving:()=>{}});
  await store.load();store.update(record('미저장'));
  assert.equal(await store.refresh(),false);assert.equal(reads,1);
  response.reject(Error('offline'));await assert.rejects(store.flush());
  assert.equal(await store.refresh(),false);assert.equal(reads,1);
  assert.equal(view.friends[0].name,'미저장');
});

test('조회 도중 시작해 완료한 저장도 늦은 읽기 응답으로 덮어쓰지 않는다',async()=>{
  const response=deferred();let reads=0,view;
  const store=createAccountStore({request:body=>body?Promise.resolve({revision:3}):++reads===1
    ?Promise.resolve({revision:1,data:record('처음')}):response.promise,
    onData:value=>view=value,onError:()=>{},onSaving:()=>{}});
  await store.load();const refreshing=store.refresh();
  await store.commit(()=>record('방금 저장'));
  response.resolve({revision:2,data:record('늦은 조회')});
  assert.equal(await refreshing,false);assert.equal(view.friends[0].name,'방금 저장');
});

test('작성 중에는 조회하지 않고 조회 도중 작성이 시작돼도 응답을 적용하지 않는다',async()=>{
  const response=deferred();let reads=0,view,editing=true;
  const store=createAccountStore({request:()=>++reads===1?Promise.resolve({revision:1,data:record('기존')}):response.promise,
    onData:value=>view=value,onError:()=>{},onSaving:()=>{}});
  await store.load();assert.equal(await store.refresh(()=>!editing),false);assert.equal(reads,1);
  editing=false;const refreshing=store.refresh(()=>!editing);editing=true;
  response.resolve({revision:2,data:record('새 기록')});
  assert.equal(await refreshing,false);assert.equal(view.friends[0].name,'기존');
});

test('로그아웃 뒤 도착한 갱신 응답은 다른 계정 화면에 반영되지 않는다',async()=>{
  const response=deferred(),seen=[];let reads=0;
  const store=createAccountStore({request:()=>++reads===1?Promise.resolve({revision:1,data:record('A')}):response.promise,
    onData:value=>seen.push(value),onError:()=>{},onSaving:()=>{}});
  await store.load();const refreshing=store.refresh();store.dispose();
  response.resolve({revision:2,data:record('A 최신')});await assert.rejects(refreshing);
  assert.equal(seen.length,1);
});

test('명시적으로 기록을 다시 읽는 동안 자동 갱신이나 저장 요청을 겹치지 않는다',async()=>{
  const response=deferred();let reads=0,view;
  const store=createAccountStore({request:()=>++reads===1?Promise.resolve({revision:1,data:record('기존')}):response.promise,
    onData:value=>view=value,onError:()=>{},onSaving:()=>{}});
  await store.load();const loading=store.load(),again=store.load();await turn();
  assert.equal(await store.refresh(),false);assert.equal(store.update(record('쓰기')),false);
  await assert.rejects(store.commit(()=>record('쓰기')),/이전 요청/);assert.equal(reads,2);
  response.resolve({revision:2,data:record('최신')});await Promise.all([loading,again]);
  assert.equal(view.friends[0].name,'최신');
});

test('모임 종료는 서버 응답 뒤에만 반영하고 저장 실패 후 재시도한다',async()=>{
  const {closeEvent}=require('../src/features/group/utils/event-draft');
  const people=[{id:'a',name:'A'},{id:'b',name:'B'}];
  const expense={id:'e',name:'식사',date:'2026-12-03',payer:'a',amount:10000,items:[{amount:10000,people:['a','b']}]};
  const original={...emptyData(),events:[{id:'g',people,expenses:[expense],payments:[],revisions:[],closed:false}]};
  const first=deferred(),second=deferred();let writes=0,view;
  const store=createAccountStore({request:body=>!body?Promise.resolve({revision:1,data:original}):++writes===1?first.promise:second.promise,
    onData:value=>view=value,onError:()=>{},onSaving:()=>{}});
  const finish=()=>store.commit(data=>({...data,events:data.events.map(event=>closeEvent(event,'r','2026-12-03T00:00:00Z'))}));
  await store.load();const failed=finish();await turn();
  assert.equal(view.events[0].closed,false);assert.equal(await store.refresh(),false);
  first.reject(Error('offline'));await assert.rejects(failed,/offline/);
  assert.deepEqual(view,original);
  const saved=finish();await turn();assert.equal(view.events[0].closed,false);
  second.resolve({revision:2});await saved;
  assert.equal(view.events[0].closed,true);assert.equal(view.events[0].revisions.length,1);
  assert.deepEqual(view.events[0].revisions[0].result.transfers,[{from:'b',to:'a',amount:5000}]);
  await assert.rejects(finish(),/모임 상태/);assert.equal(writes,2);
});

test('다른 기기와 충돌한 종료는 기존 모임과 정산 사본을 바꾸지 않는다',async()=>{
  const {closeEvent}=require('../src/features/group/utils/event-draft');let view;
  const original={...emptyData(),events:[{id:'g',people:[],expenses:[],payments:[],revisions:[],closed:false}]};
  const store=createAccountStore({request:async body=>{
    if(!body)return{revision:1,data:original};
    throw Object.assign(Error('conflict'),{status:409});
  },onData:value=>view=value,onError:()=>{},onSaving:()=>{}});
  await store.load();await assert.rejects(store.commit(data=>({...data,events:data.events.map(event=>closeEvent(event,'r','now'))})),{status:409});
  assert.deepEqual(view,original);
});
