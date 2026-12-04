const { createSseParser } = require('../../../shared/utils/sse');

// fetchImpl is injected so the same authenticated stream works on Expo and web.
function connectGroupEvents({ fetchImpl, url, token, groupId, onVersion, onStatus, onRevoked, timers = globalThis }) {
  let active = true, generation = 0, controller, reader, retryTimer, watchdog, attempts = 0;
  const clear = () => { timers.clearTimeout(retryTimer); timers.clearTimeout(watchdog); };
  const stop = () => { active = false; generation++; clear(); controller?.abort(); reader?.cancel().catch(() => {}); };
  async function open() {
    const run = ++generation;
    const current = () => active && generation === run;
    controller = new AbortController();
    let localReader;
    const touch = () => {
      timers.clearTimeout(watchdog);
      watchdog = timers.setTimeout(() => { controller.abort(); localReader?.cancel().catch(() => {}); }, 45000);
    };
    onStatus('connecting'); touch();
    try {
      const response = await fetchImpl(url, { method: 'GET', headers: { Accept: 'text/event-stream', Authorization: `Bearer ${token}` }, cache: 'no-store', signal: controller.signal });
      if (!current()) return;
      if ([401, 403, 404].includes(response.status)) { stop(); onRevoked(); return; }
      if (!response.ok || !response.headers.get('content-type')?.includes('text/event-stream') || !response.body) throw Error('Stream unavailable');
      const decoder = new TextDecoder();
      const parse = createSseParser(event => {
        if (!current()) return;
        if (event.type === 'access-revoked') { stop(); onRevoked(); return; }
        if (event.type !== 'group-version') return;
        const value = JSON.parse(event.data);
        if (value.groupId !== groupId || typeof value.version !== 'string' || !value.version || value.version.length > 128) throw Error('Invalid group event');
        attempts = 0; onStatus('connected'); onVersion(value.version);
      });
      localReader = response.body.getReader(); reader = localReader;
      while (current()) {
        const chunk = await localReader.read();
        if (!current() || chunk.done) break;
        touch(); parse(decoder.decode(chunk.value, { stream: true }));
      }
    } catch { /* Reconnection and the version fallback handle network failures. */ }
    finally {
      if (localReader) { localReader.cancel().catch(() => {}); }
      if (current()) {
        timers.clearTimeout(watchdog);
        onStatus('disconnected');
        retryTimer = timers.setTimeout(open, Math.min(15000, 1000 * 2 ** Math.min(attempts++, 4)));
      }
    }
  }
  open();
  return stop;
}
module.exports = { connectGroupEvents };
