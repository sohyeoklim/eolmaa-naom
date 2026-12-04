// A viewed member snapshot only changes after acknowledgement and a successful read.
function createSharedGroupView({ event, connect, load, checkVersion, onState, onRefresh, timers = globalThis }) {
  let active = true, epoch = 0, disconnect, poll, checkingVersion = false;
  let state = { event, changed: false, checking: true, refreshing: false, unavailable: false, error: '', connection: 'connecting' };
  const emit = patch => { if (active) { state = { ...state, ...patch }; onState(state); } };
  function version(value) {
    if (typeof value !== 'string' || !value || value.length > 128) return;
    emit({ checking: false, changed: state.changed || value !== state.event.sharing?.version });
  }
  function revoked() {
    emit({ unavailable: true, checking: false, refreshing: false, error: '' });
    halt(); onRefresh?.();
  }
  function halt() { epoch++; disconnect?.(); disconnect = null; timers.clearInterval(poll); }
  async function verify(run) {
    if (!active || run !== epoch || checkingVersion || state.unavailable) return;
    checkingVersion = true;
    try { const result = await checkVersion(); if (active && run === epoch) version(result.version); }
    catch (error) { if (active && run === epoch && [401, 403, 404].includes(error.status)) revoked(); }
    finally { if (active && run === epoch) checkingVersion = false; }
  }
  function start() {
    const run = ++epoch;
    checkingVersion = false;
    const current = callback => (...args) => { if (active && run === epoch) callback(...args); };
    disconnect = connect({
      onVersion: current(version), onRevoked: current(revoked),
      onStatus: current(connection => {
        emit({ connection, ...(connection === 'disconnected' ? { checking: true } : {}) });
        if (connection === 'disconnected') verify(run);
      }),
    });
    if (!active || run !== epoch) { disconnect?.(); return; }
    verify(run);
    poll = timers.setInterval(() => { if (state.connection !== 'connected') verify(run); }, 15000);
  }
  async function refresh() {
    if (!active || state.refreshing || state.unavailable) return false;
    halt();
    const run = epoch;
    emit({ refreshing: true, checking: true, error: '' });
    try {
      const next = await load();
      if (!active || run !== epoch) return false;
      if (!next?.readOnly || next.sharing?.id !== event.sharing.id) { revoked(); return false; }
      if (typeof next.sharing.version !== 'string' || !next.sharing.version) throw Error('Missing version');
      emit({ event: next, changed: false, refreshing: false, error: '', connection: 'connecting' });
      onRefresh?.(); start();
      return true;
    } catch (error) {
      if (!active || run !== epoch) return false;
      if ([401, 403, 404].includes(error.status)) { revoked(); return false; }
      emit({ refreshing: false, error: '최신 내역을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.' });
      start(); return false;
    }
  }
  emit({}); start();
  return { refresh, dispose() { active = false; halt(); }, get state() { return state; } };
}
module.exports = { createSharedGroupView };
