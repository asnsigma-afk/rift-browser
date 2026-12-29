import http from 'node:http';

const PORT = Number(process.env.FREELLM_PORT || 31415);
const MODEL = 'rift-local-demo';

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function replyFor(messages) {
  const last = [...messages].reverse().find((item) => item.role === 'user');
  const text = String(last?.content || '');
  if (/summarize the page/i.test(text)) {
    return [
      'This page is a local demo article about Rift, the private desktop browser for gamers and creators.',
      '',
      '- Rift renders web pages with Chromium and keeps all settings on this PC.',
      '- The local AI sidebar streams answers only from this mock freeellm server.',
      '- No telemetry or cloud logging is used anywhere in the browser.',
      '',
      'Next step: open the AI sidebar on any real web page to summarize it for real.'
    ].join('\n');
  }
  const question = text.split('Question:').pop()?.trim() || 'your question';
  return [
    `**Rift local demo AI** here. I received your request: "${question.slice(0, 120)}".`,
    '',
    'This answer comes from the mock freeellm server on `127.0.0.1:31415`. It proves the streaming path, token counter, and raw JSON inspector all work end to end.',
    '',
    'Try asking about the page text, or press **Summarize page** to test the context flow.'
  ].join('\n');
}

function streamReply(res, content, model) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  });
  const pieces = content.match(/.{1,18}/gs) || [content];
  let index = 0;
  const timer = setInterval(() => {
    if (index < pieces.length) {
      const chunk = { id: 'chatcmpl-demo', object: 'chat.completion.chunk', model, choices: [{ index: 0, delta: { content: pieces[index] }, finish_reason: null }] };
      res.write(`data: ${JSON.stringify(chunk)}\n\n`);
      index += 1;
      return;
    }
    clearInterval(timer);
    const done = { id: 'chatcmpl-demo', object: 'chat.completion.chunk', model, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] };
    res.write(`data: ${JSON.stringify(done)}\n\n`);
    const usage = { id: 'chatcmpl-demo', object: 'chat.completion.chunk', model, choices: [], usage: { prompt_tokens: 120, completion_tokens: pieces.length * 4, total_tokens: 120 + pieces.length * 4 } };
    res.write(`data: ${JSON.stringify(usage)}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }, 18);
  res.on('close', () => clearInterval(timer));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' });
    res.end();
    return;
  }
  if (req.method === 'GET' && (url.pathname === '/v1/models' || url.pathname === '/models')) {
    console.log('[mock-freeellm] GET models');
    sendJson(res, 200, { object: 'list', data: [{ id: MODEL, object: 'model', owned_by: 'local' }, { id: 'rift-local-coder', object: 'model', owned_by: 'local' }] });
    return;
  }
  if (req.method === 'POST' && (url.pathname === '/v1/chat/completions' || url.pathname === '/chat/completions')) {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 4_000_000) req.destroy();
    });
    req.on('end', () => {
      let body = {};
      try {
        body = JSON.parse(raw);
      } catch {
        sendJson(res, 400, { error: { message: 'Invalid JSON body.' } });
        return;
      }
      const model = typeof body.model === 'string' && body.model ? body.model : MODEL;
      const messages = Array.isArray(body.messages) ? body.messages : [];
      console.log(`[mock-freeellm] POST chat model=${model} messages=${messages.length} stream=${Boolean(body.stream)}`);
      const content = replyFor(messages);
      if (body.stream === false) {
        sendJson(res, 200, {
          id: 'chatcmpl-demo',
          object: 'chat.completion',
          model,
          choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 100, completion_tokens: Math.round(content.length / 4), total_tokens: 100 + Math.round(content.length / 4) }
        });
        return;
      }
      streamReply(res, content, model);
    });
    return;
  }
  if (req.method === 'GET' && url.pathname === '/') {
    sendJson(res, 200, { name: 'Rift mock freeellm', endpoints: ['/v1/models', '/v1/chat/completions'] });
    return;
  }
  sendJson(res, 404, { error: { message: 'Not found. Use /v1/models or /v1/chat/completions.' } });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[mock-freeellm] listening on http://127.0.0.1:${PORT}/v1`);
});
