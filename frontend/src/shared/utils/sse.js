// Incremental SSE framing, including CRLF split across network chunks.
function createSseParser(onEvent) {
  let buffer = '', data = [], name = '';
  function line(value) {
    if (!value) {
      if (data.length) onEvent({ type: name || 'message', data: data.join('\n') });
      data = []; name = '';
      return;
    }
    if (value.startsWith(':')) return;
    const colon = value.indexOf(':');
    const field = colon < 0 ? value : value.slice(0, colon);
    let content = colon < 0 ? '' : value.slice(colon + 1);
    if (content.startsWith(' ')) content = content.slice(1);
    if (field === 'event') name = content;
    if (field === 'data') data.push(content);
    if (data.reduce((size, item) => size + item.length, 0) > 16384) throw Error('SSE event too large');
  }
  return chunk => {
    buffer += chunk;
    if (buffer.length > 65536) throw Error('SSE buffer too large');
    while (true) {
      const index = buffer.search(/[\r\n]/);
      if (index < 0 || buffer[index] === '\r' && index === buffer.length - 1) return;
      const size = buffer[index] === '\r' && buffer[index + 1] === '\n' ? 2 : 1;
      line(buffer.slice(0, index).replace(/^\uFEFF/, ''));
      buffer = buffer.slice(index + size);
    }
  };
}
module.exports = { createSseParser };
