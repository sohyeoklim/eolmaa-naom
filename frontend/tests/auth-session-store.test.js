const test = require('node:test');
const assert = require('node:assert/strict');
const { createSessionStore } = require('../src/features/user/utils/auth-session-store');
const apiUrl = 'http://127.0.0.1:8080';
const key = 'jeongchongmu_auth_session';
const browserStorage = () => {
  const data = new Map();
  return { getItem: name => data.get(name) ?? null, setItem: (name, value) => data.set(name, value), removeItem: name => data.delete(name) };
};
const sessionStore = (storage, url = apiUrl) => createSessionStore({ apiUrl: url, getStorage: () => storage });

test('새로고침으로 앱을 다시 생성해도 같은 탭의 로그인 토큰을 복원한다', async () => {
  const storage = browserStorage();
  await sessionStore(storage).save('test-token-a');
  const reloaded = sessionStore(storage);
  assert.equal(await reloaded.load(), 'test-token-a');
  assert.deepEqual(JSON.parse(storage.getItem(key)), { url: apiUrl, token: 'test-token-a' });
});

test('명시적 로그아웃과 만료 처리로 지운 세션은 새로고침해도 복원하지 않는다', async () => {
  const storage = browserStorage();
  await sessionStore(storage).save('test-token-a');
  await sessionStore(storage).clear();
  assert.equal(storage.getItem(key), null);
  assert.equal(await sessionStore(storage).load(), null);
});

test('다른 계정으로 로그인하면 이후 새로고침에서 새 계정 토큰만 복원한다', async () => {
  const storage = browserStorage();
  const store = sessionStore(storage);
  await store.save('test-token-a');
  await store.clear();
  await store.save('test-token-b');
  assert.equal(await sessionStore(storage).load(), 'test-token-b');
});

test('다른 API 서버에 저장한 토큰은 복원하거나 전송하지 않는다', async () => {
  const storage = browserStorage();
  await sessionStore(storage).save('test-token-a');
  assert.equal(await sessionStore(storage, 'https://other.example').load(), null);
});

test('빈 저장소·손상된 JSON·잘못된 토큰은 로그인으로 취급하지 않는다', async () => {
  const storage = browserStorage();
  assert.equal(await sessionStore(storage).load(), null);
  for (const value of ['{bad', 'null', '[]', '{}', JSON.stringify({ url: apiUrl, token: 123 }), JSON.stringify({ url: apiUrl, token: ' ' })]) {
    storage.setItem(key, value);
    assert.equal(await sessionStore(storage).load(), null);
  }
  for (const token of ['', '  ', null, 123]) await assert.rejects(sessionStore(storage).save(token));
});

test('다른 탭의 독립된 저장소나 저장소가 없는 환경에서는 토큰을 공유하지 않는다', async () => {
  const firstTab = browserStorage(), secondTab = browserStorage();
  await sessionStore(firstTab).save('test-token-a');
  assert.equal(await sessionStore(secondTab).load(), null);
  await assert.rejects(sessionStore(undefined).load(), /저장/);
});

test('비동기 SecureStore 어댑터도 저장·복원·삭제를 기다린다', async () => {
  const storage = browserStorage();
  const asyncStorage = Object.fromEntries(Object.entries(storage).map(([name, fn]) => [name, async (...args) => { await Promise.resolve(); return fn(...args); }]));
  await sessionStore(asyncStorage).save('test-native-token');
  assert.equal(await sessionStore(asyncStorage).load(), 'test-native-token');
  await sessionStore(asyncStorage).clear();
  assert.equal(await sessionStore(asyncStorage).load(), null);
});

test('저장소 쓰기가 거부되면 로그인을 저장했다고 처리하지 않는다', async () => {
  const storage = browserStorage();
  storage.setItem = () => { throw Error('storage unavailable'); };
  await assert.rejects(sessionStore(storage).save('test-token'), /unavailable/);
  assert.equal(await sessionStore(storage).load(), null);
});

test('웹의 영구 저장소를 공유하는 새 탭과 재실행은 동일한 세션을 복원한다',async()=>{
 const storage=browserStorage(),first=sessionStore(storage),second=sessionStore(storage);
 await first.save('persistent');assert.equal(await second.load(),'persistent');
 await second.clear('persistent');assert.equal(await first.load(),null);
});

test('탭 단위 기존 세션을 한 번 이전하고 로그아웃 후에는 이전 세션을 복원하지 않는다',async()=>{
 const local=browserStorage(),legacy=browserStorage();await sessionStore(legacy).save('old');
 const {load,clear}=createSessionStore({apiUrl,getStorage:()=>local,getLegacyStorage:()=>legacy});
 assert.equal(await load(),'old');assert.equal(legacy.getItem(key),null);
 assert.equal(await sessionStore(local).load(),'old');await clear('old');assert.equal(await load(),null);
});

test('이전 계정의 늦은 만료 처리는 다른 탭에서 저장한 새 세션을 삭제하지 않는다',async()=>{
 const storage=browserStorage(),store=sessionStore(storage);await store.save('new');
 await store.clear('old');assert.equal(await store.load(),'new');
});
