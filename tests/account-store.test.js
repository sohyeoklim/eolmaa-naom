const test=require('node:test');
const assert=require('node:assert/strict');
const {createAccountStore,emptyData}=require('../account-store');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const record=name=>({friends:[{id:name,name}],groups:[],events:[]});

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
