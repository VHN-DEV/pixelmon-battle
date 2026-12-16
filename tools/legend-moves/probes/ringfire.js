// node ringfire.js <outPrefix> <t1,t2,...>: Hoopa (fighter 0) uses its summoning rings on fighter 1; the battle is frozen at each
// tick count (from the press) for a screenshot, then runs on. env: SUMMON (roster key of the legendary called, default kyogre), W, H,
// SCALE, GAP (px between the two). A tick count "eN": N ticks after the legendary starts to leave (its alpha drops after it was 1)
const fs = require('fs');
const [out, ticks = '10,40,80'] = process.argv.slice(2);
const W = +(process.env.W || 900), H = +(process.env.H || 380), SCALE = +(process.env.SCALE || 1);
const http = (p) => fetch('http://127.0.0.1:' + (process.env.PORT || 9334) + p).then((r) => r.json());
(async () => {
  const page = (await http('/json/list')).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = {};
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; } };
  const send = (method, params = {}) => new Promise((r) => { pending[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const run = async (js) => { const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); return r.result?.exceptionDetails ? { err: r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text } : r.result?.result?.value; };
  const setup = await run(`(async () => {
    const g = __game, b = g.b, A = b.fighters[0], B = b.fighters[1], tick = () => new Promise(r => requestAnimationFrame(r));
    window.__st = window.__st || b.step; b.step = window.__st;
    const rg = g.rings.get(A);
    if (!rg) return { err: 'no rings on ' + A.name };
    const want = ${JSON.stringify(process.env.SUMMON || 'kyogre')};
    if (g.summons.some(s => s.k === want)) g.summons = g.summons.filter(s => s.k === want);
    for (const t of [...b.teams, ...(b.rk?.sides || [])]) { t.lastSwitch = 1e12; t.enteredAt = 1e12; }
    for (const f of [A, B]) { f.think = () => {}; b.abort(f); f.hp = f.hpShown = f.hpChip = f.maxHp; f.status = null; f.stages && Object.keys(f.stages).forEach(k => f.stages[k] = 0); }
    const cx = (b.bounds.minX + b.bounds.maxX) / 2, cy = (b.bounds.minY + b.bounds.maxY) / 2, gap = ${+(process.env.GAP || 220)};
    A.x = cx - gap / 2; B.x = cx + gap / 2; A.y = B.y = cy;
    for (let i = 0; i < 20; i++) await tick();
    b.fx.list.length = 0;
    rg.readyAt = 0; rg.want = true; rg.lastKey = null;
    window.__rf = { hp0: B.hp, t0: b.tick, exit: null };
    (function watch() { const s = g.rings.get(A)?.use, al = s?.ally?.alpha; if (al === 1) __rf.seen = true; if (__rf.seen && __rf.exit == null && (al < 0.99 || s?.done)) __rf.exit = b.tick; if (__rf.exit == null) requestAnimationFrame(watch); })();
    return { hoopa: A.name, foe: B.name, summons: g.summons.map(s => s.k).join(',') };
  })()`);
  console.log(JSON.stringify(setup));
  if (setup?.err) { ws.close(); return; }
  for (const at of ticks.split(',')) {
    const p = await run(`(async () => {
      const g = __game, b = g.b, A = b.fighters[0], B = b.fighters[1], tick = () => new Promise(r => requestAnimationFrame(r));
      b.step = window.__st;
      const until = () => ${JSON.stringify(at)}.startsWith('e') ? (__rf.exit != null && b.tick >= __rf.exit + +${JSON.stringify(at)}.slice(1)) : b.tick >= __rf.t0 + +${JSON.stringify(at)};
      for (let i = 0; i < 3000 && !until(); i++) await tick();
      b.step = function () {};
      await tick(); await tick();
      const c = b.cam, rc = document.querySelector('#stage canvas').getBoundingClientRect(), k = rc.width / 1920;
      const sx = f => rc.x + k * (960 + (f.x - c.x) * c.z), sy = f => rc.y + k * (540 + (f.y - f.z - f.bodyH * 0.5 - c.y) * c.z);
      const s = g.rings.get(A)?.use;
      return { x: (sx(A) + sx(B)) / 2, y: (sy(A) + sy(B)) / 2, t: b.tick - __rf.t0, out: s ? (s.done ? 'gone' : s.ally.name) : null };
    })()`);
    if (!p || p.err) { console.log(JSON.stringify(p)); break; }
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: Math.max(0, p.x - W / 2), y: Math.max(0, p.y - H * 0.6), width: W, height: H, scale: SCALE } });
    fs.writeFileSync(`${out}_${at}.png`, Buffer.from(shot.result.data, 'base64'));
    console.log(JSON.stringify({ at, out: p.out }));
  }
  const end = await run(`(async () => {
    const g = __game, b = g.b, A = b.fighters[0], B = b.fighters[1], tick = () => new Promise(r => requestAnimationFrame(r));
    b.step = window.__st;
    for (let i = 0; i < 1500 && g.rings.get(A)?.use && !g.rings.get(A).use.done; i++) await tick();
    return { ticks: b.tick - __rf.t0, dmg: Math.round(__rf.hp0 - B.hp), foeHp: Math.round(B.hp) + '/' + B.maxHp, errs: window.__errs };
  })()`);
  console.log(JSON.stringify(end));
  ws.close();
})();
