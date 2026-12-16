// node cdp.js <cmd> [arg]: drives the headless Chrome on port $PORT (9333 if unset) (one page tab, reused across calls)
//   open <url> | eval <js> | shot <file.png> | wait <ms>
const [cmd, arg] = process.argv.slice(2);
const http = (p, method = 'GET') => fetch('http://127.0.0.1:' + (process.env.PORT || 9333) + p, { method }).then(r => r.json());
(async () => {
  let page = (await http('/json/list')).find(t => t.type === 'page');
  if (!page) page = await http('/json/new?about:blank', 'PUT');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pending = {};
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; } };
  const send = (method, params = {}) => new Promise(r => { pending[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  if (cmd === 'open') { await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true }); await send('Page.navigate', { url: arg }); await new Promise(r => setTimeout(r, 6000)); console.log('opened', arg); }
  else if (cmd === 'eval') { const r = await send('Runtime.evaluate', { expression: arg, awaitPromise: true, returnByValue: true }); console.log(JSON.stringify(r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description ?? r, null, 1)); }
  else if (cmd === 'shot') { const r = await send('Page.captureScreenshot', { format: 'png' }); require('fs').writeFileSync(arg, Buffer.from(r.result.data, 'base64')); console.log('saved', arg); }
  else if (cmd === 'wait') { await new Promise(r => setTimeout(r, +arg)); console.log('waited', arg); }
  ws.close();
})().catch(e => { console.error(e); process.exit(1); });
