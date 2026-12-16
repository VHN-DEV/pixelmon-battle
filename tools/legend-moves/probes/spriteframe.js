// node spriteframe.js <anim> <frame|-1 = all> <out.png>: fighter 0 faced right; draws that frame of its sheet 8x, head point in cyan
const fs = require('fs'); const [anim, frame, out] = process.argv.slice(2);
const http = (p) => fetch('http://127.0.0.1:' + (process.env.PORT || 9334) + p).then((r) => r.json());
(async () => {
  const page = (await http('/json/list')).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const js = `(() => { const f = __game.b.fighters[0]; f.face(0); const a = f.anim_(${JSON.stringify(anim)}); if (!a) return 'NONE';
    const row = f.dir < a.rows ? f.dir : 0, cols = Math.round(a.sheet.width / a.w), list = ${+frame} < 0 ? [...Array(cols).keys()] : [${+frame}], Z = 8;
    const c = document.createElement('canvas'); c.width = a.w * Z * list.length; c.height = a.h * Z; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.fillStyle = '#8a8f99'; g.fillRect(0, 0, c.width, c.height);
    list.forEach((t, i) => { g.drawImage(a.sheet, t * a.w, row * a.h, a.w, a.h, i * a.w * Z, 0, a.w * Z, a.h * Z);
      const h = a.offs?.[row]?.[t]?.head; if (h) { g.strokeStyle = '#00ffff'; g.lineWidth = 2; g.strokeRect(i * a.w * Z + h.x * Z, h.y * Z, Z, Z); }
      g.fillStyle = '#fff'; g.font = '20px sans-serif'; g.fillText('f' + t, i * a.w * Z + 4, 22); });
    return JSON.stringify({ row, dir: f.dir, w: a.w, h: a.h }) + '|' + c.toDataURL('image/png'); })()`;
  ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: js, returnByValue: true } }));
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id !== 1) return; const v = m.result.result.value; if (v === undefined) { console.log(JSON.stringify(m.result).slice(0, 600)); ws.close(); return; } const [info, url] = v.split('|'); console.log(info);
    if (url) fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); ws.close(); };
})();
