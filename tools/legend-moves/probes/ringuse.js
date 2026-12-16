// node ringuse.js <mode> <outPrefix> <t1,t2,...>: Hoopa (fighter 0) uses its rings on fighter 1, as `mode` says:
//  redirect: fighter 1 uses env MOVE (any move in the species table) on Hoopa and Hoopa's rings are asked for;
//  rescue (a Doubles battle): fighter 1 uses env MOVE on Hoopa's ally (fighter 2) and Hoopa's rings are asked for;
//  banish: Hoopa turns Unbound (its form change), is taken as out long enough, and its rings are asked for.
// The battle is frozen at each tick count (from the start of the ring use) for a screenshot. env: W, H, SCALE, GAP
const fs = require('fs');
const [mode, out, ticks = '10,40,80'] = process.argv.slice(2);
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
    for (const t of [...b.teams, ...(b.rk?.sides || [])]) { t.lastSwitch = 1e12; t.enteredAt = 1e12; }
    const T = ${JSON.stringify(mode)} === 'rescue' ? b.fighters[2] : A;
    for (const f of b.fighters.filter(Boolean)) { f.think = () => {}; b.abort(f); }
    for (const f of [A, B, T]) { f.think = () => {}; b.abort(f); f.hp = f.hpShown = f.hpChip = f.maxHp; f.status = null; f.stages && Object.keys(f.stages).forEach(k => f.stages[k] = 0); }
    const cx = (b.bounds.minX + b.bounds.maxX) / 2, cy = (b.bounds.minY + b.bounds.maxY) / 2, gap = ${+(process.env.GAP || 200)};
    A.x = cx - gap / 2; B.x = cx + gap / 2; A.y = B.y = cy;
    if (T !== A) { T.x = cx - gap / 4; T.y = cy + 50; const C = b.fighters[3]; if (C) { C.x = cx + gap / 2 + 40; C.y = cy - 60; } }
    if (${JSON.stringify(mode)} === 'banish') {
      const fm = g.forms.get(A);
      if (fm && fm.at === 0) { fm.want = 1; for (let i = 0; i < 600 && fm.at !== 1; i++) await tick(); }
      for (let i = 0; i < 200 && (A.action || A.megaing); i++) await tick();
      A.x = cx - gap / 2; A.y = cy; A.think = () => {};
      rg.outSince = b.tick - 99999; rg.banishAt = 0;
    }
    for (let i = 0; i < 20; i++) await tick();
    b.fx.list.length = 0;
    rg.readyAt = 0;
    window.__rf = { T: b.fighters.indexOf(T), hpT: T.hp, hpA: A.hp, hpB: B.hp, t0: null, dex: A.spec.dex };
    if (${JSON.stringify(mode)} === 'redirect' || ${JSON.stringify(mode)} === 'rescue') {
      const m = Object.values(b.speciesTable).flatMap(s => s.moves || []).find(x => x.name === ${JSON.stringify(process.env.MOVE || 'Shadow Ball')});
      if (!m) return { err: 'no move' };
      B.face(Math.atan2(T.y - B.y, T.x - B.x)); B.foe = T; B.lastMove = m; B.actionIsMove = true; B.actionSerial++; B.action = m.run(b, B, T);
      for (let i = 0; i < 120 && rg.plan?.use !== ${JSON.stringify(mode)}; i++) await tick();
      __rf.threats = b.threats.filter(t => t.target === T).map(t => t.kind + ':' + Number.isFinite(t.obj?.x));
    }
    rg.want = true;
    for (let i = 0; i < 400 && !rg.use; i++) await tick();
    __rf.t0 = b.tick;
    return { threats: __rf.threats, hoopa: A.name, dex: A.spec.dex, foe: B.name, use: rg.use?.kind || null, plan: rg.plan?.use || null };
  })()`);
  console.log(JSON.stringify(setup));
  if (setup?.err || !setup.use) { ws.close(); return; }
  for (const at of ticks.split(',')) {
    const p = await run(`(async () => {
      const g = __game, b = g.b, A = b.fighters[0], B = b.fighters[1], tick = () => new Promise(r => requestAnimationFrame(r));
      b.step = window.__st;
      for (let i = 0; i < 3000 && b.tick < __rf.t0 + ${+at}; i++) await tick();
      b.step = function () {};
      await tick(); await tick();
      const c = b.cam, rc = document.querySelector('#stage canvas').getBoundingClientRect(), k = rc.width / 1920;
      const sx = f => rc.x + k * (960 + (f.x - c.x) * c.z), sy = f => rc.y + k * (540 + (f.y - f.z - f.bodyH * 0.5 - c.y) * c.z);
      return { x: (sx(A) + sx(B)) / 2, y: (sy(A) + sy(B)) / 2 };
    })()`);
    if (!p || p.err) { console.log(JSON.stringify(p)); break; }
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: Math.max(0, p.x - W / 2), y: Math.max(0, p.y - H * 0.6), width: W, height: H, scale: SCALE } });
    fs.writeFileSync(`${out}_${at}.png`, Buffer.from(shot.result.data, 'base64'));
  }
  const end = await run(`(async () => {
    const g = __game, b = g.b, A = b.fighters[0], B = b.fighters[1], tick = () => new Promise(r => requestAnimationFrame(r));
    b.step = window.__st;
    for (let i = 0; i < 600 && g.rings.get(A)?.use; i++) await tick();
    const T = b.fighters[__rf.T]; return { ticks: b.tick - __rf.t0, dmgT: Math.round(__rf.hpT - T.hp), T: [T.name, Math.round(T.x), Math.round(T.y), !!T.underground, T.alpha], dmgA: Math.round(__rf.hpA - A.hp), dmgB: Math.round(__rf.hpB - B.hp), B: { hp: Math.round(B.hp), fainted: !!B.fainted, hidden: !!B.hidden }, over: !!b.over, phase: b.phase, errs: window.__errs };
  })()`);
  console.log(JSON.stringify(end));
  ws.close();
})();
