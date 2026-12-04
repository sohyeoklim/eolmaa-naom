const test = require('node:test');
const assert = require('node:assert/strict');
const { verifySession } = require('../src/features/user/utils/auth-session-verification');

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
};

function harness(session = { token: 'a', user: { id: 'user-a' } }) {
  const state = { session, storedToken: session?.token || 'saved', epoch: 0, unavailable: 0, cleared: 0, published: 0 };
  state.verify = fetchUser => {
    const epoch = ++state.epoch;
    return verifySession({
      session: state.session,
      loadSession: async () => state.storedToken,
      fetchUser,
      isCurrent: () => epoch === state.epoch,
      onVerified: next => { state.session = next; state.published++; },
      onUnauthorized: async () => { state.session = null; state.storedToken = null; state.cleared++; },
      onUnavailable: () => { state.unavailable++; },
    });
  };
  return state;
}

test('앱 복귀의 연결 오류·시간 초과·5xx·429는 기존 세션과 화면의 수명을 유지한다', async () => {
  for (const error of [Error('offline'), Object.assign(Error('timeout'), { name: 'AbortError' }),
    ...[500, 503, 429].map(status => Object.assign(Error('temporary'), { status }))]) {
    const state = harness(), original = state.session;
    await state.verify(async () => { throw error; });
    assert.equal(state.session, original);
    assert.equal(state.storedToken, 'a');
    assert.equal(state.published, 0);
    assert.equal(state.cleared, 0);
    assert.equal(state.unavailable, 1);
  }
});

test('서버가 401을 반환할 때만 세션과 저장된 토큰을 지운다', async () => {
  const state = harness();
  await state.verify(async () => { throw Object.assign(Error('expired'), { status: 401 }); });
  assert.equal(state.session, null);
  assert.equal(state.storedToken, null);
  assert.equal(state.cleared, 1);
  assert.equal(state.unavailable, 0);
});

test('첫 실행의 통신 실패는 미검증 토큰을 로그인으로 취급하지 않으며 재검증에 재사용한다', async () => {
  const state = harness(null);
  await state.verify(async () => { throw Error('offline'); });
  assert.equal(state.session, null);
  assert.equal(state.storedToken, 'saved');
  await state.verify(async token => { assert.equal(token, 'saved'); return { id: 'restored' }; });
  assert.deepEqual(state.session, { token: 'saved', user: { id: 'restored' } });
});

test('연결 복구 후에는 같은 토큰으로 회원 정보를 갱신한다', async () => {
  const state = harness();
  await state.verify(async () => { throw Error('offline'); });
  await state.verify(async token => { assert.equal(token, 'a'); return { id: 'user-a', nickname: '새 별명' }; });
  assert.equal(state.session.token, 'a');
  assert.equal(state.session.user.nickname, '새 별명');
  assert.equal(state.cleared, 0);
});

test('로그아웃·계정 전환·더 최신 검증 후 도착한 응답은 현재 세션을 변경하지 않는다', async () => {
  for (const failure of [false, true]) {
    const state = harness(), late = deferred();
    const checking = state.verify(() => late.promise);
    state.epoch++;
    state.session = { token: 'b', user: { id: 'user-b' } };
    state.storedToken = 'b';
    if (failure) late.reject(Object.assign(Error('old expired token'), { status: 401 }));
    else late.resolve({ id: 'user-a' });
    await checking;
    assert.equal(state.session.token, 'b');
    assert.equal(state.storedToken, 'b');
    assert.equal(state.cleared, 0);
    assert.equal(state.published, 0);
  }
});
