// node orb-scan.js <out.json> [holder:Move ... | @ids.txt]: checks that charge orbs grow steadily (the rule: from a dot to full size evenly
// through the whole charge, never popping in half grown). After `bash setupL.sh ...` has opened a battle, it runs each move on
// fighter 0 (every move implementation the game uses when no ids are given), stepping the battle without drawing it; on each tick
// it draws only the move's own visuals (not particles) into a canvas centred on the user's head and counts their solid pixels.
// The charge window runs from the first "...charge" sound (or the move's start) to the release: the first hit, or the tick the
// drawing jumps once it has grown past a dot (a beam or a flying orb leaving). The orb's radius is sqrt(pixels / pi), so a linear ramp reads as linear.
// Writes every move's curve and verdict to out.json and prints the moves that break the rule:
//   pops       radius already >= 50% of its full size a quarter into the charge
//   fullEarly  at 90% of its full size before 60% of the charge
//   steady     follows the rule;  noOrb  nothing orb-sized drawn round the head
// It measures pixels, not shapes: a body aura or a glowing fist is counted as an orb, so a flagged move still needs a look:
// SHEET=<prefix> also writes contact sheets <prefix>_1.png, ... (12 moves each): per move its verdict and the move's own visuals at
// 10, 30, 50, 75 and 100% of the charge and 3 ticks after the release, round a cyan cross on the user's head (the foe is to the right).
// env: PORT (Chrome's debugging port, 9334 if unset).
const fs = require('fs');
const { execSync } = require('child_process');

const PORT = process.env.PORT || 9334;
const SHEET = process.env.SHEET;
const [out, ...args] = process.argv.slice(2);
// ids on the command line, or one per line in a file given as @file
const only = args.flatMap((a) => (a.startsWith('@') ? fs.readFileSync(a.slice(1), 'utf8').split(/\r?\n/).filter(Boolean) : [a]));
const http = (p) => fetch(`http://127.0.0.1:${PORT}${p}`).then((r) => r.json());

/** Verdict on one move's curve (pixels per tick), see the header. */
function classify({ curve, charge, hit }) {
  const start = charge ?? 0;
  let end = hit ?? curve.length,
    max = 0;
  for (let t = start; t < end; t++) {
    if (max > 60 && curve[t] > 2.5 * max) {
      end = t;
      break;
    }
    max = Math.max(max, curve[t]);
  }
  const radius = curve.slice(start, end).map((n) => Math.sqrt(n / Math.PI));
  const full = Math.max(0, ...radius),
    length = radius.length;
  if (full < 3 || length < 8) return { kind: 'noOrb', length, from: start, to: end };
  const quarter = radius[Math.floor(0.25 * (length - 1))] / full;
  const fullAt = radius.findIndex((r) => r >= 0.9 * full) / length;
  const kind = quarter >= 0.5 ? 'pops' : fullAt < 0.6 ? 'fullEarly' : 'steady';
  return { kind, length, quarter: +quarter.toFixed(2), fullAt: +fullAt.toFixed(2), from: start, to: end };
}

(async () => {
  const page = (await http('/json/list')).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = {};
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending[m.id]) {
      pending[m.id](m);
      delete pending[m.id];
    }
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      pending[++id] = r;
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (js) => {
    const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true });
    return r.result?.exceptionDetails ? { err: r.result.exceptionDetails.exception?.description || 'error' } : r.result?.result?.value;
  };
  const newBattle = () => execSync('bash setupL.sh Bulbasaur Squirtle Charmander', { cwd: __dirname, env: { ...process.env, PORT } });

  // The moves to run: one id (holder:Move) for each move implementation the game's rosters use, or the ids given.
  const ids = only.length
    ? only
    : await evaluate(`(async () => {
    const b = __game.b, ids = new Set(), add = (m) => ids.add(typeof m === 'string' ? m : m.id), seen = new Set(), out = [];
    for (const url of ['/roster.json', '/adventure/species.json']) {
      const data = await (await fetch(url)).json();
      for (const s of Array.isArray(data) ? data : Object.values(data)) { (s.pool || []).forEach(add); (s.defaults || []).forEach(add); }
    }
    for (const id of ids) {
      const i = id.indexOf(':'), m = b.speciesTable[id.slice(0, i)]?.moves?.find((x) => x.name === id.slice(i + 1));
      if (m && !seen.has(m.run)) { seen.add(m.run); out.push(id); }
    }
    return out;
  })()`);
  if (!Array.isArray(ids)) throw new Error(`no battle open (run setupL.sh first): ${JSON.stringify(ids)}`);

  const measure = (moveId) =>
    evaluate(`(() => {
    const b = __game.b, A = b.fighters[0], B = b.fighters[1];
    if (b.over || !A || !B) return { over: true };
    const step = Object.getPrototypeOf(b).step; // the battle's own step, without the page's drawing
    b.step = () => {}; // the page's loop stands still meanwhile
    const id = ${JSON.stringify(moveId)}, i = id.indexOf(':');
    const m = b.speciesTable[id.slice(0, i)]?.moves?.find((x) => x.name === id.slice(i + 1));
    if (!m) return { err: 'no such move', final: true };
    for (const f of [A, B]) { b.abort(f); f.hp = f.hpShown = f.hpChip = f.maxHp; f.status = null; f.frozen = 0; f.think = () => {}; }
    const cx = (b.bounds.minX + b.bounds.maxX) / 2, cy = (b.bounds.minY + b.bounds.maxY) / 2;
    const gap = Math.max(50, Math.min(170, m.range ? (m.range[0] + m.range[1]) / 2 : 120));
    A.x = cx - gap / 2; B.x = cx + gap / 2; A.y = B.y = cy;
    b.fx.list.length = 0;
    const before = new Set(b.visuals), canvas = new OffscreenCanvas(160, 160), ctx = canvas.getContext('2d', { willReadFrequently: true });
    const t0 = b.tick, curve = [], frames = (window.__frames = []), sfx = b.sfx;
    let hit = null, charge = null, err = null;
    b.sfx = function (name, ...rest) { if (charge == null && /charge/.test(name)) charge = b.tick - t0; return sfx.call(this, name, ...rest); };
    try {
      A.lastUsed[m.name] = b.tick; A.lastMove = m; A.face(Math.atan2(B.y - A.y, B.x - A.x));
      A.action = m.run(b, A, B); A.actionIsMove = true; A.actionSerial = (A.actionSerial || 0) + 1;
      for (let t = 0; t < 400 && A.action; t++) {
        step.call(b);
        if (hit == null && B.hp < B.maxHp) hit = t;
        B.hp = B.maxHp; A.hp = Math.max(A.hp, 1);
        const head = A.pt('head');
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 160, 160); ctx.setTransform(1, 0, 0, 1, 80 - head.x, 80 - head.y);
        for (const v of b.visuals) if (!before.has(v) && !v.dead && v.draw) { ctx.save(); try { v.draw(ctx, b.frame, 0); } catch {} ctx.restore(); }
        const data = ctx.getImageData(0, 0, 160, 160).data;
        let solid = 0;
        for (let k = 3; k < data.length; k += 4) if (data[k] > 140) solid++;
        curve.push(solid);
        if (${!!SHEET}) frames.push(canvas.transferToImageBitmap());
      }
    } catch (e) { err = String(e).slice(0, 160); }
    b.sfx = sfx; b.abort(A); b.fx.list.length = 0;
    return { name: m.name, cat: m.cat, charge, hit, curve, err };
  })()`);

  const rows = [];
  // A sheet row: the verdict, then the centre 100x100 of the frames at the given ticks, twice as large.
  const sheetRow = (label, ticks) =>
    evaluate(`(() => {
    const cell = 200, left = 230, row = new OffscreenCanvas(left + 6 * cell, cell), c = row.getContext('2d');
    c.imageSmoothingEnabled = false; c.fillStyle = '#1a2028'; c.fillRect(0, 0, row.width, cell);
    c.fillStyle = '#ffffff'; c.font = '14px sans-serif';
    ${JSON.stringify(label)}.split('\\n').forEach((line, i) => c.fillText(line, 6, 22 + i * 18));
    ${JSON.stringify(ticks)}.forEach((t, i) => {
      const x = left + i * cell, f = __frames[Math.min(t, __frames.length - 1)];
      c.fillStyle = '#2a3440'; c.fillRect(x + 1, 1, cell - 2, cell - 2);
      if (f) c.drawImage(f, 30, 30, 100, 100, x, 0, cell, cell);
      c.strokeStyle = '#00ffff'; c.beginPath(); c.moveTo(x + 92, 100); c.lineTo(x + 108, 100); c.moveTo(x + 100, 92); c.lineTo(x + 100, 108); c.stroke();
      c.fillStyle = '#9aa8b8'; c.fillText('t' + t, x + 6, cell - 8);
    });
    (window.__rows ||= []).push(row.transferToImageBitmap());
  })()`);
  // A fresh battle reloads the page and loses the rows kept there, so the sheets are written out before each one.
  let sheetCount = 0;
  const writeSheets = async () => {
    for (;;) {
      const data = await evaluate(`(async () => {
        const rows = (window.__rows || []).splice(0, 12); if (!rows.length) return null;
        const sheet = new OffscreenCanvas(rows[0].width, rows.length * rows[0].height), c = sheet.getContext('2d');
        rows.forEach((r, i) => c.drawImage(r, 0, i * r.height));
        const blob = await sheet.convertToBlob({ type: 'image/png' });
        return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(',')[1]); fr.readAsDataURL(blob); });
      })()`);
      if (!data) break;
      fs.writeFileSync(`${SHEET}_${++sheetCount}.png`, Buffer.from(data, 'base64'));
    }
  };
  if (SHEET) await evaluate('window.__rows = []');
  for (let k = 0; k < ids.length; k++) {
    let r = await measure(ids[k]);
    for (let tries = 0; (r.over || (r.err && !r.final)) && tries < 1; tries++) {
      if (SHEET) await writeSheets();
      newBattle();
      r = await measure(ids[k]);
    } // a fresh battle, then again
    const row = { id: ids[k], ...r, ...(r.err || r.over ? { kind: 'error' } : classify(r)) };
    rows.push(row);
    if (SHEET && row.kind !== 'error') {
      const at = [0.1, 0.3, 0.5, 0.75, 1].map((f) => Math.round(row.from + f * (row.to - row.from - 1))).concat(row.to + 3);
      await sheetRow(`${row.id}\n${row.kind} ${row.quarter ?? ''} ${row.fullAt ?? ''}\ncharge ${row.from}-${row.to}`, at);
    }
    if (k % 50 === 49) process.stdout.write(`${k + 1} `);
  }
  fs.writeFileSync(out, JSON.stringify(rows));
  if (SHEET) await writeSheets();
  const count = {};
  for (const r of rows) count[r.kind] = (count[r.kind] || 0) + 1;
  console.log('\n' + JSON.stringify(count));
  for (const r of rows)
    if (r.kind === 'pops' || r.kind === 'fullEarly' || r.kind === 'error')
      console.log(`${r.id} [${r.cat}] ${r.kind}${r.err ? ' ' + r.err : ` quarter=${r.quarter} fullAt=${r.fullAt} ticks=${r.length}`}`);
  ws.close();
})();
