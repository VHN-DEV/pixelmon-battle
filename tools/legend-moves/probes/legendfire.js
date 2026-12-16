// node legendfire.js "<Move>" <outPrefix> <t1,t2,...>: your fighter 0 uses its own move <Move> (from its move list, i.e. the pool id)
// on fighter 1; the battle is frozen at each tick count for a screenshot round both fighters, then runs on. Reports the hit and errors.
const fs = require('fs');
const [moveName, out, ticks = '20,40,60'] = process.argv.slice(2);
// env: FOCUS=mid|foe|user (what the shot is centred on), W, H (clip in screen px), SCALE (zoom of the saved image), PRE (code run
// on the fighters A, B and the battle b just before the move, e.g. PRE='A.stages.spa=2')
const W = +(process.env.W || 720), H = +(process.env.H || 400), SCALE = +(process.env.SCALE || 1);
const http = (p) => fetch('http://127.0.0.1:' + (process.env.PORT || 9334) + p).then((r) => r.json());
(async () => {
  const page = (await http('/json/list')).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = {};
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; } };
  const send = (method, params = {}) => new Promise((r) => { pending[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const run = async (js) => { const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); return r.result?.exceptionDetails ? { err: r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text } : r.result?.result?.value; };
  const setup = await run(`(async () => {
    const b = __game.b, A = b.fighters[0], B = b.fighters[1], tick = () => new Promise(r => requestAnimationFrame(r));
    if (b.over) return { err: 'battle is over: start a new one' };
    window.__st = window.__st || b.step; b.step = window.__st;
    const [holder, bare] = ${JSON.stringify(moveName)}.includes(':') ? ${JSON.stringify(moveName)}.split(':') : [null, ${JSON.stringify(moveName)}];
    const named = x => x.name === bare;
    const m = holder ? b.speciesTable?.[holder]?.moves?.find(named)
      : A.moves.find(named) || Object.values(b.speciesTable || {}).flatMap(s => s.moves || []).find(named);
    if (!m) return { err: 'no ' + ${JSON.stringify(moveName)} + ' in ' + A.name + ': ' + A.moves.map(x => x.name).join(', ') };
    for (const t of [...b.teams, ...(b.rk?.sides || [])]) { t.lastSwitch = 1e12; t.enteredAt = 1e12; }
    for (const f of [A, B]) { f.think = () => {}; b.abort(f); f.hp = f.hpShown = f.hpChip = f.maxHp; f.status = null; f.frozen = 0; f.stages && Object.keys(f.stages).forEach(k => f.stages[k] = 0); }
    const cx = (b.bounds.minX + b.bounds.maxX) / 2, cy = (b.bounds.minY + b.bounds.maxY) / 2;
    const gap = Math.max(50, Math.min(170, m.range ? (m.range[0] + m.range[1]) / 2 : 120));
    A.x = cx - gap / 2; B.x = cx + gap / 2; A.y = B.y = cy;
    for (let i = 0; i < 20; i++) await tick();
    b.fx.list.length = 0;
    ${process.env.PRE || ''};
    window.__lf = { m, hp0: B.hp, t0: b.tick };
    if (window.__mark) window.__mark.dead = true; window.__mark = null;
    if (${JSON.stringify(!!process.env.MARK)}) window.__mark = b.visual({ layer: 'top', draw: (ctx) => { const h = A.pt('head'); ctx.save(); ctx.strokeStyle = '#00ffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(h.x - 4, h.y); ctx.lineTo(h.x + 4, h.y); ctx.moveTo(h.x, h.y - 4); ctx.lineTo(h.x, h.y + 4); ctx.stroke(); ctx.restore(); } });
    A.lastUsed[m.name] = b.tick; A.lastMove = m; A.face(Math.atan2(B.y - A.y, B.x - A.x)); A.action = m.run(b, A, B); A.actionIsMove = true; A.actionSerial = (A.actionSerial || 0) + 1;
    return { user: A.name, foe: B.name, move: m.name + ' ' + m.type + ' ' + m.cat + ' ' + m.power };
  })()`);
  console.log(JSON.stringify(setup));
  if (setup?.err) { ws.close(); return; }
  for (const at of ticks.split(',').map(Number)) {
    const p = await run(`(async () => {
      const b = __game.b, A = b.fighters[0], B = b.fighters[1], tick = () => new Promise(r => requestAnimationFrame(r));
      b.step = window.__st;
      while (b.tick < __lf.t0 + ${at}) await tick();
      b.step = function () {};
      await tick(); await tick();
      const c = b.cam, rc = document.querySelector('#stage canvas').getBoundingClientRect(), k = rc.width / 1920;
      const sx = f => rc.x + k * (960 + (f.x - c.x) * c.z), sy = f => rc.y + k * (540 + (f.y - f.z - f.bodyH * 0.5 - c.y) * c.z);
      const F = ${JSON.stringify(process.env.FOCUS || 'mid')}; if (F === 'head') { const h = A.pt('head'); return { x: rc.x + k * (960 + (h.x - c.x) * c.z), y: rc.y + k * (540 + (h.y - c.y) * c.z) + ${H} * 0.1, t: b.tick - __lf.t0, acting: !!A.action, scale: A.scale, camz: c.z }; } return { x: F === 'foe' ? sx(B) : F === 'user' ? sx(A) : (sx(A) + sx(B)) / 2, y: F === 'foe' ? sy(B) : F === 'user' ? sy(A) : (sy(A) + sy(B)) / 2, t: b.tick - __lf.t0, acting: !!A.action };
    })()`);
    if (!p || p.err) { console.log(JSON.stringify(p)); break; }
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: Math.max(0, p.x - W / 2), y: Math.max(0, p.y - H * 0.6), width: W, height: H, scale: SCALE } });
    fs.writeFileSync(`${out}_${at}.png`, Buffer.from(shot.result.data, 'base64'));
  }
  const end = await run(`(async () => {
    const b = __game.b, A = b.fighters[0], B = b.fighters[1], tick = () => new Promise(r => requestAnimationFrame(r));
    b.step = window.__st;
    for (let i = 0; i < 600 && A.action; i++) await tick();
    for (let i = 0; i < 30; i++) await tick();
    if (window.__mark) window.__mark.dead = true;
    return { done: !A.action, ticks: b.tick - __lf.t0, dmg: Math.round(__lf.hp0 - B.hp), foeHp: Math.round(B.hp) + '/' + B.maxHp, foeStatus: B.status, errs: window.__errs };
  })()`);
  console.log(JSON.stringify(end));
  ws.close();
})();
