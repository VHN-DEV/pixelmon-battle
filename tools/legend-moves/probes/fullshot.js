// node fullshot.js <url> <out.png>: opens url in the headless Chrome and saves the whole page
const fs = require('fs'), [url, out] = process.argv.slice(2);
const http = (p) => fetch('http://127.0.0.1:' + (process.env.PORT || 9334) + p).then((r) => r.json());
(async () => {
  const page = (await http('/json/list')).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = {};
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; } };
  const send = (method, params = {}) => new Promise((r) => { pending[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.navigate', { url }); await new Promise((r) => setTimeout(r, 2500));
  const size = (await send('Runtime.evaluate', { expression: '[document.body.scrollWidth, document.body.scrollHeight]', returnByValue: true })).result.result.value;
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: size[0], height: size[1], scale: 1 } });
  fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64')); console.log(out, size.join('x')); ws.close();
})();
