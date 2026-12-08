const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const source = ts.transpileModule(
  fs.readFileSync(require.resolve('../src/features/notification/api/device-notifications.native.js'), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } },
).outputText;

function load(expoGo, notifications = {}, platform = 'android') {
  const exports = {};
  let imports = 0;
  vm.runInNewContext(source, {
    exports,
    process: { env: {} },
    require(name) {
      if (name === 'expo') return { isRunningInExpoGo: () => expoGo };
      if (name === 'expo-constants') return { easConfig: { projectId: 'test-project' } };
      if (name === 'react-native') return { Platform: { OS: platform } };
      if (name === 'expo-notifications') { imports++; return notifications; }
      throw Error(`Unexpected import: ${name}`);
    },
  });
  return { api: exports, get imports() { return imports; } };
}

test('Expo Go에서는 알림 모듈·권한·푸시 리스너를 초기화하지 않는다', async () => {
  for (const platform of ['android', 'ios']) {
    const state = load(true, {}, platform);
    assert.equal(state.api.supportsDeviceNotifications, false);
    const unsubscribe = state.api.subscribeNotificationOpens(() => assert.fail('Unexpected notification'));
    unsubscribe();
    await assert.rejects(state.api.getDeviceNotificationToken(), /설치한 얼마 나옴 앱/);
    assert.equal(state.imports, 0);
  }
});

test('설치형 앱에서는 권한 요청·토큰 발급·알림 열기와 리스너 정리를 유지한다', async () => {
  const calls = [];
  let listener;
  const notifications = {
    AndroidImportance: { DEFAULT: 3 },
    IosAuthorizationStatus: { PROVISIONAL: 3 },
    setNotificationHandler: () => calls.push('handler'),
    setNotificationChannelAsync: async () => calls.push('channel'),
    getPermissionsAsync: async () => ({ granted: false }),
    requestPermissionsAsync: async () => { calls.push('permission'); return { granted: true }; },
    getExpoPushTokenAsync: async ({ projectId }) => { assert.equal(projectId, 'test-project'); return { data: 'test-token' }; },
    addNotificationResponseReceivedListener: callback => { listener = callback; return { remove: () => calls.push('removed') }; },
    getLastNotificationResponseAsync: async () => null,
    clearLastNotificationResponseAsync: async () => {},
  };
  const state = load(false, notifications);
  assert.equal(state.api.supportsDeviceNotifications, true);
  assert.equal(await state.api.getDeviceNotificationToken(), 'test-token');
  let opened;
  const unsubscribe = state.api.subscribeNotificationOpens(value => { opened=value;calls.push('opened'); });
  const response = { notification: { request: { content: { data: { notificationId: 'notice-1',kind:'ledger_goal_reminder',eventId:'ledger:2027-01' } } } } };
  listener(response);
  listener(response);
  unsubscribe();
  listener({ notification: { request: { content: { data: { notificationId: 'notice-2' } } } } });
  assert.deepEqual(calls, ['handler', 'channel', 'permission', 'opened', 'removed']);
  assert.equal(JSON.stringify(opened),JSON.stringify({notificationId:'notice-1',kind:'ledger_goal_reminder',eventId:'ledger:2027-01'}));
  assert.equal(state.imports, 1);
});
