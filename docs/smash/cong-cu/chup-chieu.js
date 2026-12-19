// MOVES="id|t1,t2,...|gap;..." [FOE="move id": the foe fires it back at once, for a clash] [SHINY=1] [W= H= SCALE=] node docs/battle/cong-cu/chup-chieu.js <out prefix> <species key> [skin key=base]
//   e.g. MOVES="pbLugiaMoves:Dive|10,30,60,90;Aeroblast|40,60" node docs/battle/cong-cu/chup-chieu.js C:/tmp/a lugia
// A builder battle (2D) led by that Pokémon; nobody thinks; it uses each move on the foe's lead from `gap` px away (default: the middle
// of its range); the battle is frozen at each tick for a screenshot: <out>-<Move>_<tick>.png. A move is named by its pool id, or by
// its name if the Pokémon has it in battle.
const path = require('node:path');
const fs = require('node:fs');
const ROOT = path.resolve(__dirname, '../../..');
const { launchChrome } = require(path.join(ROOT, 'tests/browser/chrome'));
const { startTestServer } = require(path.join(ROOT, 'tests/browser/test-server'));
const [out, mon, skin = 'base'] = process.argv.slice(2);
const W = +(process.env.W || 640), H = +(process.env.H || 360), SCALE = +(process.env.SCALE || 1.5);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const server = await startTestServer();
  const chrome = await launchChrome({ width: 1280, height: 800 });
  const page = await chrome.newPage();
  const until = async (expr, ms = 90000) => {
    for (let t = 0; t < ms; t += 300) { if (await page.evaluate(expr).catch(() => false)) return true; await sleep(300); }
    throw new Error('timeout: ' + expr);
  };
  const click = (sel) => page.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no ' + ${JSON.stringify(sel)}); e.click(); return true; })()`);
  const search = (q) => page.evaluate(`(() => { const s = document.getElementById('search'); s.value = ${JSON.stringify(q)}; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  try {
    await page.goto(server.url + '/index.html?debug=1');
    await until(`document.querySelectorAll('.card').length > 20`);
    for (const k of [mon, ...['pikachu', 'charizard', 'snorlax'].filter((k) => k !== mon).slice(0, 2)]) {
      await search(k);
      await until(`!!document.querySelector('[data-f="card-${k}"]')`);
      await click(`[data-f="card-${k}"]`);
      await sleep(300);
    }
    if (process.env.SHINY) {
      await search(mon);
      await until(`!!document.querySelector('[data-f="info-${mon}"]')`);
      await click(`[data-f="info-${mon}"]`);
      await until(`!!document.querySelector('.shinybtn')`);
      await click('.shinybtn');
      await sleep(400);
      await page.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    }
    if (skin !== 'base') {
      await search(mon);
      await until(`!!document.querySelector('[data-f="info-${mon}"]')`);
      await click(`[data-f="info-${mon}"]`);
      await until(`!!document.querySelector('[data-f="tab-skins"]')`);
      await click('[data-f="tab-skins"]');
      await until(`!!document.querySelector('[data-f="art-${skin}"]')`);
      await click(`[data-f="art-${skin}"]`);
      await sleep(300);
      await page.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    }
    await page.evaluate(`[...document.querySelectorAll('#views button')].find(b => b.textContent === '2D')?.click()`);
    await until(`!document.getElementById('findBtn').disabled`, 120000);
    await page.evaluate(`window.__r = Math.random; Math.random = () => 0.999; true`);
    await click('#findBtn');
    const step = async () => page.evaluate(`(() => { const sh = document.querySelector('#fieldRoll'); if (sh) { Math.random = window.__r; sh.querySelector('.tiles') && sh.click(); const go = sh.querySelector('button.primary'); if (go && !go.hidden) go.click(); } document.querySelector('#fieldLead .leadcard')?.click(); return [!!sh, !!document.querySelector('#fieldLead'), !!window.__game]; })()`);
    for (let i = 0; i < 20; i++) { console.log(JSON.stringify(await step())); await sleep(500); if (await page.evaluate(`!!(window.__game && __game.b)`)) break; }
    await until(`!!(window.__game && __game.b && __game.b.phase === 'fight' && __game.b.fighters[1])`, 120000);
    await page.evaluate(`(() => { const b = __game.b; for (const t of [...b.teams, ...(b.rk?.sides || [])]) { t.lastSwitch = 1e12; t.enteredAt = 1e12; } for (const f of b.fighters) { f.think = () => {}; b.abort(f); } return true; })()`);
    await sleep(1500);
    for (const mv of process.env.MOVES.split(';').map((m) => { const [id, t, gap] = m.split('|'); return { id, key: id.split(':').pop().replace(/ /g, ''), ticks: t.split(',').map(Number), gap: +gap || 0 }; })) {
    const setup = await page.evaluate(`(async () => {
      const b = __game.b, A = b.fighters[0], B = b.fighters[1], tick = () => new Promise(r => requestAnimationFrame(r));
      if (window.__st) b.step = window.__st; b.sand11 = null;
      const id = ${JSON.stringify(mv.id)}, m = id.includes(':') ? (await import('/engine.bundle.js')).moveObj(id) : A.moves.find(x => x.name === id);
      if (!m) return { err: 'no move in ' + A.moves.map(x => x.name).join(', ') };
      for (const f of [A, B]) { f.think = () => {}; b.abort(f); f.hp = f.hpShown = f.hpChip = f.maxHp; f.status = null; }
      const cx = (b.bounds.minX + b.bounds.maxX) / 2, cy = (b.bounds.minY + b.bounds.maxY) / 2;
      const gap = ${mv.gap || 'Math.max(60, Math.min(200, (m.range[0] + m.range[1]) / 2))'};
      A.x = cx - gap / 2; B.x = cx + gap / 2; A.y = B.y = cy;
      for (let i = 0; i < 20; i++) await tick();
      b.fx.list.length = 0;
      window.__st = window.__st || b.step;
      window.__lf = { m, hp0: B.hp, t0: b.tick };
      A.lastUsed[m.name] = b.tick; A.lastMove = m; A.face(Math.atan2(B.y - A.y, B.x - A.x)); A.actionSerial = (A.actionSerial || 0) + 1; A.action = m.run(b, A, B); A.actionIsMove = true;
      const back = ${JSON.stringify(process.env.FOE || '')};
      if (back) { const fm = (await import('/engine.bundle.js')).moveObj(back); B.lastMove = fm; B.lastUsed[fm.name] = b.tick; B.face(Math.atan2(A.y - B.y, A.x - B.x)); B.actionSerial = (B.actionSerial || 0) + 1; B.action = fm.run(b, B, A); B.actionIsMove = true; }
      return { user: A.name, dex: A.spec?.dex, foe: B.name, gap, scale: A.scale };
    })()`);
    console.log(JSON.stringify(setup));
    if (setup.err) continue;
    for (const at of mv.ticks) {
      const p = await page.evaluate(`(async () => {
        const b = __game.b, A = b.fighters[0], B = b.fighters[1], tick = () => new Promise(r => requestAnimationFrame(r));
        b.step = window.__st;
        while (b.tick < __lf.t0 + ${at}) await tick();
        b.step = function () {};
        await tick(); await tick();
        const c = b.cam, rc = document.querySelector('#stage canvas').getBoundingClientRect(), k = rc.width / 1920;
        const sx = f => rc.x + k * (960 + (f.x - c.x) * c.z), sy = f => rc.y + k * (540 + (f.y - f.z - f.bodyH * 0.5 - c.y) * c.z);
        return { x: (sx(A) + sx(B)) / 2, y: (sy(A) + sy(B)) / 2, t: b.tick - __lf.t0, z: A.z };
      })()`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: Math.max(0, p.x - W / 2), y: Math.max(0, p.y - H * 0.6), width: W, height: H, scale: SCALE } });
      fs.writeFileSync(`${out}-${mv.key}_${at}.png`, Buffer.from(shot.data, 'base64'));
      console.log("t", at, "z", Math.round(p.z));
    }
    const end = await page.evaluate(`(async () => {
      const b = __game.b, A = b.fighters[0], B = b.fighters[1], tick = () => new Promise(r => requestAnimationFrame(r));
      b.step = window.__st;
      for (let i = 0; i < 600 && A.action; i++) await tick();
      return { done: !A.action, ticks: b.tick - __lf.t0, dmg: Math.round(__lf.hp0 - B.hp) };
    })()`);
    console.log(JSON.stringify(end));
    console.log('errors:', page.pageErrors);
    }
  } finally {
    await page.close();
    await chrome.close();
    server.stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
