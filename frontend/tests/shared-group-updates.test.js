const test = require('node:test');
const assert = require('node:assert/strict');
const { createSseParser } = require('../src/shared/utils/sse');
const { connectGroupEvents } = require('../src/features/group/utils/group-event-stream');
const { createSharedGroupView } = require('../src/features/group/utils/shared-group-view');
const tick = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
function timers() {
  let id = 0; const pending = new Map();
  return {
    pending,
    setTimeout(fn, delay) { pending.set(++id, { fn, delay }); return id; }, clearTimeout(key) { pending.delete(key); },
    setInterval(fn, delay) { pending.set(++id, { fn, delay, interval: true }); return id; }, clearInterval(key) { pending.delete(key); },
    fire(delay) { const pair = [...pending].find(([, item]) => item.delay === delay); assert.ok(pair, `No timer at ${delay}`); if (!pair[1].interval) pending.delete(pair[0]); pair[1].fn(); },
  };
}
const event = (version = 'v1', amount = 10) => ({ id: 'shared:group', readOnly: true, sharing: { id: 'group', role: 'member', version }, expenses: [{ amount }] });
function viewSetup(options = {}) {
  const clock = timers(), connections = [], states = [];
  let loads = 0, refreshes = 0;
  const monitor = createSharedGroupView({ event: event(), timers: clock,
    connect(callbacks) { const connection = { ...callbacks, stopped: false }; connections.push(connection); return () => { connection.stopped = true; }; },
    load: () => { loads++; return options.load ? options.load() : Promise.resolve(event('v2', 20)); },
    checkVersion: options.checkVersion || (() => Promise.resolve({ version: 'v1' })),
    onState: state => states.push(state), onRefresh: () => refreshes++,
  });
  return { monitor, clock, connections, states, get loads() { return loads; }, get refreshes() { return refreshes; } };
}

test('SSE는 분할된 CRLF·여러 data 행·주석을 처리하며 너무 큰 이벤트를 거부한다', () => {
  const received = [], parse = createSseParser(value => received.push(value));
  parse('\uFEFF: ping\r'); parse('\nevent: group-version\r\ndata: first\r'); parse('\ndata: second\r\n\r'); parse('\n');
  assert.deepEqual(received, [{ type: 'group-version', data: 'first\nsecond' }]);
  parse(': ping\n\n'); assert.equal(received.length, 1);
  assert.throws(() => parse('data: ' + 'a'.repeat(17000) + '\n'), /too large/);
});

test('변경 안내 후 확인 전에는 화면 스냅샷을 유지하고 확인하면 가장 최근 데이터를 읽는다', async () => {
  let serverVersion = 'v2';
  const s = viewSetup({ checkVersion: () => Promise.resolve({ version: serverVersion }), load: () => { serverVersion = 'v3'; return Promise.resolve(event('v3', 30)); } });
  await tick();
  assert.equal(s.monitor.state.changed, true); assert.equal(s.monitor.state.event.expenses[0].amount, 10);
  s.connections[0].onVersion('v3'); assert.equal(s.loads, 0);
  assert.equal(await s.monitor.refresh(), true);
  assert.equal(s.monitor.state.event.expenses[0].amount, 30); assert.equal(s.connections[0].stopped, true);
  s.connections[1].onVersion('v3'); assert.equal(s.monitor.state.changed, false);
  assert.equal(s.monitor.state.checking, false); assert.equal(s.refreshes, 1);
  s.monitor.dispose(); assert.equal(s.clock.pending.size, 0);
});

test('갱신 도중 추가 수정과 이전 연결에서 늦게 도착한 이벤트도 놓치거나 덮어쓰지 않는다', async () => {
  const pending = deferred();
  let serverVersion = 'v1';
  const s = viewSetup({ load: () => pending.promise, checkVersion: () => Promise.resolve({ version: serverVersion }) });
  await tick();s.connections[0].onVersion('v2');
  const refreshing = s.monitor.refresh(); assert.equal(s.monitor.state.refreshing, true);
  assert.equal(await s.monitor.refresh(), false);
  serverVersion = 'v2'; pending.resolve(event('v2', 20)); await refreshing;
  s.connections[0].onVersion('old-connection'); assert.equal(s.monitor.state.changed, false);
  s.connections[1].onVersion('v3'); assert.equal(s.monitor.state.changed, true);
  assert.equal(s.monitor.state.event.expenses[0].amount, 20);
  s.monitor.dispose();
});

test('조회 실패하면 안내와 기존 스냅샷을 유지하며 재시도로만 새 데이터로 전환한다', async () => {
  let attempt = 0;
  const s = viewSetup({ load: () => ++attempt === 1 ? Promise.reject(Error('offline')) : Promise.resolve(event('v2', 20)), checkVersion: () => Promise.resolve({ version: 'v2' }) });
  await tick();assert.equal(await s.monitor.refresh(), false);
  assert.equal(s.monitor.state.changed, true);assert.match(s.monitor.state.error, /다시 시도/);assert.equal(s.monitor.state.event.expenses[0].amount, 10);
  assert.equal(await s.monitor.refresh(), true);assert.equal(s.monitor.state.event.expenses[0].amount, 20);
  s.monitor.dispose();
});

test('연결이 끊기면 버전 조회로 변경을 감지하고 권한 해제 후에는 재조회·타이머를 중단한다', async () => {
  let version = 'v1';
  const s = viewSetup({ checkVersion: () => Promise.resolve({ version }) });
  await tick();s.connections[0].onStatus('disconnected');await tick();
  version = 'v2';s.clock.fire(15000);await tick();
  assert.equal(s.monitor.state.changed, true);
  s.connections[0].onRevoked();assert.equal(s.monitor.state.unavailable, true);
  assert.equal(s.connections[0].stopped, true);assert.equal(s.clock.pending.size, 0);
  assert.equal(await s.monitor.refresh(), false);s.monitor.dispose();
});

test('화면 종료·계정 전환 후 도착한 조회 결과나 이벤트는 화면에 반영하지 않는다', async () => {
  const pending = deferred();const s = viewSetup({ load: () => pending.promise });
  await tick();s.connections[0].onVersion('v2');const loading = s.monitor.refresh();
  s.monitor.dispose();const count = s.states.length;
  pending.resolve(event('v2', 20));assert.equal(await loading, false);
  s.connections[0].onVersion('v3');assert.equal(s.states.length, count);assert.equal(s.clock.pending.size, 0);
});

test('총무 인계·권한 해제 응답은 기존 금액으로 돌아가지 않고 화면을 차단한다', async () => {
  for (const load of [() => Promise.resolve({ id: 'owner-event' }), () => Promise.reject(Object.assign(Error('denied'), { status: 404 }))]) {
    const s = viewSetup({ load });await tick();s.connections[0].onVersion('v2');
    assert.equal(await s.monitor.refresh(), false);assert.equal(s.monitor.state.unavailable, true);s.monitor.dispose();
  }
});

function streamingResponse() {
  let control;
  const body = new ReadableStream({ start(controller) { control = controller; } });
  return { response: { ok: true, status: 200, headers: new Headers({ 'content-type': 'text/event-stream;charset=UTF-8' }), body },
    send: text => control.enqueue(new TextEncoder().encode(text)), close: () => control.close() };
}
test('웹·앱 공용 SSE 연결은 토큰을 헤더로 보내고 스트림 종료 후 재연결하며 종료 시 정리한다', async () => {
  const clock = timers(), requests = [], streams = [], versions = [], statuses = [];
  const stop = connectGroupEvents({ url: 'https://api.example.test/api/shared-groups/group/events', groupId: 'group', token: 'private-token', timers: clock,
    fetchImpl: async (url, options) => { requests.push({ url, options });const stream = streamingResponse();streams.push(stream);return stream.response; },
    onVersion: value => versions.push(value), onStatus: value => statuses.push(value), onRevoked: () => assert.fail('Unexpected revocation'),
  });
  await tick();assert.equal(requests[0].options.headers.Authorization, 'Bearer private-token');assert.equal(requests[0].url.includes('private-token'), false);
  streams[0].send('event: group-version\r\ndata: {"groupId":"group","version":"v2"}\r');streams[0].send('\n\r\n');await tick();assert.deepEqual(versions, ['v2']);
  streams[0].close();await tick();assert.equal(statuses.at(-1), 'disconnected');
  clock.fire(1000);await tick();assert.equal(requests.length, 2);
  streams[1].send('event: group-version\ndata: {"groupId":"group","version":"v3"}\n\n');await tick();assert.deepEqual(versions, ['v2', 'v3']);
  stop();await tick();assert.equal(clock.pending.size, 0);assert.equal(requests[1].options.signal.aborted, true);
});

test('SSE 권한 실패는 무한 재연결하지 않고 다른 모임의 이벤트는 적용하지 않는다', async () => {
  const clock = timers();let revoked = 0;
  connectGroupEvents({ url: '/events', groupId: 'group', token: 'token', timers: clock, fetchImpl: async () => ({ status: 401 }), onVersion: () => assert.fail(), onStatus: () => {}, onRevoked: () => revoked++ });
  await tick();assert.equal(revoked, 1);assert.equal(clock.pending.size, 0);
  const stream = streamingResponse(), received = [];
  const stop = connectGroupEvents({ url: '/events', groupId: 'group', token: 'token', timers: clock, fetchImpl: async () => stream.response, onVersion: value => received.push(value), onStatus: () => {}, onRevoked: () => revoked++ });
  await tick();stream.send('event: group-version\ndata: {"groupId":"other-group","version":"secret"}\n\n');await tick();
  assert.deepEqual(received, []);stop();assert.equal(clock.pending.size, 0);
});
