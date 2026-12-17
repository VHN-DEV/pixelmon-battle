// node orb-place.js <out.json> [holder:Move ... | @ids.txt]: where each charge orb gathers, against the rule that it gathers just in
// front of the mouth and never over the head (a species with real hands may hold it between them). After `bash setupL.sh <Lead>
// ...` has opened a battle, it runs each move on fighter 0, the lead, stepping the battle without drawing it, as orb-scan.js does.
// On each tick it draws only the move's own visuals round the lead's head and takes their largest solid blob as the orb. On the
// tick it first reaches 90% of its size in the charge (the window orb-scan.js finds) it compares the orb's centre with the point patch 07's pbLmOrbAtMouth gives for an orb
// of its radius (the engine's build of that function, copied onto the page, its head not raised: the tip the way it faces): `off` is the distance in screen pixels, `fwd` and
// `up` the offset along the way the lead faces and up the screen.
// SHEET=<prefix> also writes contact sheets <prefix>_1.png, ... (12 moves each): the lead and the move's visuals at 30 and 60% of
// the way to that tick, on it, and 3 ticks after the release, a cyan cross on its head and a magenta one at the mouth point.
// env: PORT (Chrome's debugging port, 9334 if unset), LEAD (the lead's name for a fresh battle, Bulbasaur if unset).
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PORT = process.env.PORT || 9334;
const SHEET = process.env.SHEET;
const LEAD = process.env.LEAD || 'Bulbasaur';
const [out, ...args] = process.argv.slice(2);
const only = args.flatMap((a) => (a.startsWith('@') ? fs.readFileSync(a.slice(1), 'utf8').split(/\r?\n/).filter(Boolean) : [a]));

// Patch 07's mouth finder as the build has it: its three functions and the cache they share, put on the page as __pbMouth.
const lm = fs.readFileSync(path.join(__dirname, '../../../engine/patches/07-legend-moves/signature-moves.js'), 'utf8');
const fn = (name) => {
  const i = lm.indexOf(`function ${name}(`);
  return lm.slice(i, lm.indexOf('\n}\n', i) + 2);
};
const helpers = `const pbLmSheetPixels = new WeakMap();\n${fn('pbLmPixels')}\n${fn('pbLmHeadTip')}\n${fn('pbLmOrbAtMouth')}\nwindow.__pbMouth = pbLmOrbAtMouth;`;

/** The charge window of a curve (pixels per tick), as orb-scan.js finds it: from the charge sound to the hit or the jump. */
function window_({ curve, charge, hit }) {
  const from = charge ?? 0;
  let to = hit ?? curve.length,
    max = 0;
  for (let t = from; t < to; t++) {
    if (max > 60 && curve[t] > 2.5 * max) {
      to = t;
      break;
    }
    max = Math.max(max, curve[t]);
  }
  return { from, to };
}

(async () => {
  const page = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page');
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
  const evaluate = (js) =>
    new Promise((r) => {
      pending[++id] = (m) =>
        r(m.result?.exceptionDetails ? { err: m.result.exceptionDetails.exception?.description || 'error' } : m.result?.result?.value);
      ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: js, awaitPromise: true, returnByValue: true } }));
    });
  const newBattle = async () => {
    execSync(`bash setupL.sh ${LEAD} Squirtle Charmander`, { cwd: __dirname, env: { ...process.env, PORT } });
    await evaluate(`(() => { ${helpers} })()`);
  };
  await evaluate(`(() => { ${helpers} })()`);

  const measure = (moveId) =>
    evaluate(`(() => {
    const b = __game.b, A = b.fighters[0], B = b.fighters[1];
    if (b.over || !A || !B) return { over: true };
    const step = Object.getPrototypeOf(b).step;
    b.step = () => {};
    const id = ${JSON.stringify(moveId)}, i = id.indexOf(':');
    const m = b.speciesTable[id.slice(0, i)]?.moves?.find((x) => x.name === id.slice(i + 1));
    if (!m) return { err: 'no such move', final: true };
    for (const f of [A, B]) { b.abort(f); f.hp = f.hpShown = f.hpChip = f.maxHp; f.status = null; f.frozen = 0; f.think = () => {}; }
    const cx = (b.bounds.minX + b.bounds.maxX) / 2, cy = (b.bounds.minY + b.bounds.maxY) / 2;
    const gap = Math.max(50, Math.min(170, m.range ? (m.range[0] + m.range[1]) / 2 : 120));
    A.x = cx - gap / 2; B.x = cx + gap / 2; A.y = B.y = cy;
    b.fx.list.length = 0;
    const S = 200, before = new Set(b.visuals);
    const canvas = new OffscreenCanvas(S, S), ctx = canvas.getContext('2d', { willReadFrequently: true });
    const body = new OffscreenCanvas(S, S), bctx = body.getContext('2d');
    const t0 = b.tick, curve = [], blobs = [], mouths = [], sfx = b.sfx;
    const frames = (window.__frames = []), bodies = (window.__bodies = []), marks = (window.__marks = []);
    let hit = null, charge = null, err = null;
    b.sfx = function (name, ...rest) { if (charge == null && /charge/.test(name)) charge = b.tick - t0; return sfx.call(this, name, ...rest); };
    // The largest 4-connected blob of solid pixels: its centre (canvas pixels) and size.
    const seen = new Uint8Array(S * S), stack = new Int32Array(S * S);
    const largest = (data) => {
      seen.fill(0);
      let best = null;
      for (let p = 0; p < S * S; p++) {
        if (seen[p] || data[p * 4 + 3] <= 140) continue;
        let n = 0, sx = 0, sy = 0, x0 = S, x1 = 0, y0 = S, y1 = 0, top = 0;
        stack[top++] = p; seen[p] = 1;
        while (top) {
          const q = stack[--top], x = q % S, y = (q - x) / S;
          n++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          for (const r of [x > 0 ? q - 1 : -1, x < S - 1 ? q + 1 : -1, y > 0 ? q - S : -1, y < S - 1 ? q + S : -1])
            if (r >= 0 && !seen[r] && data[r * 4 + 3] > 140) { seen[r] = 1; stack[top++] = r; }
        }
        if (!best || n > best.n) best = { n, x: sx / n, y: sy / n, w: x1 - x0 + 1, h: y1 - y0 + 1 };
      }
      return best;
    };
    try {
      A.lastUsed[m.name] = b.tick; A.lastMove = m; A.face(Math.atan2(B.y - A.y, B.x - A.x));
      A.action = m.run(b, A, B); A.actionIsMove = true; A.actionSerial = (A.actionSerial || 0) + 1;
      for (let t = 0; t < 400 && A.action; t++) {
        step.call(b);
        if (hit == null && B.hp < B.maxHp) hit = t;
        B.hp = B.maxHp; A.hp = Math.max(A.hp, 1);
        const head = A.pt('head'), ox = S / 2 - head.x, oy = S / 2 - head.y;
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, S, S); ctx.setTransform(1, 0, 0, 1, ox, oy);
        for (const v of b.visuals) if (!before.has(v) && !v.dead && v.draw) { ctx.save(); try { v.draw(ctx, b.frame, 0); } catch {} ctx.restore(); }
        const data = ctx.getImageData(0, 0, S, S).data;
        let solid = 0;
        for (let k = 3; k < data.length; k += 4) if (data[k] > 140) solid++;
        curve.push(solid);
        const blob = largest(data);
        if (blob) { blob.x -= ox; blob.y -= oy; }
        blobs.push(blob);
        const r = blob ? Math.sqrt(blob.n / Math.PI) : 0, at = __pbMouth(A, A.ang, r, false), tip = __pbMouth(A, A.ang, -2, false);
        mouths.push({ x: at.x, y: at.y, tx: tip.x, ty: tip.y, ang: A.ang, hx: head.x, hy: head.y });
        if (${!!SHEET}) {
          frames.push(canvas.transferToImageBitmap());
          bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.clearRect(0, 0, S, S); bctx.setTransform(1, 0, 0, 1, ox, oy);
          try { A.draw(bctx, b.frame); } catch {}
          bodies.push(body.transferToImageBitmap());
          marks.push({ mx: tip.x + ox, my: tip.y + oy });
        }
      }
    } catch (e) { err = String(e).slice(0, 160); }
    b.sfx = sfx; b.abort(A); b.fx.list.length = 0;
    return { lead: A.spec?.name, dex: A.spec?.dex, charge, hit, curve, blobs, mouths, err };
  })()`);

  // A sheet row: the verdict, then the centre 80x80 of the lead and the move at the given ticks, three times as large.
  const addRow = (label, ticks) =>
    evaluate(`(() => {
    const ticks = ${JSON.stringify(ticks)}, cell = 240, left = 230, row = new OffscreenCanvas(left + ticks.length * cell, cell), c = row.getContext('2d');
    c.imageSmoothingEnabled = false; c.fillStyle = '#1a2028'; c.fillRect(0, 0, row.width, cell);
    c.fillStyle = '#ffffff'; c.font = '14px sans-serif';
    ${JSON.stringify(label)}.split('\\n').forEach((line, i) => c.fillText(line, 6, 22 + i * 18));
    const cross = (x, y, color) => { c.strokeStyle = color; c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x + 7, y); c.moveTo(x, y - 7); c.lineTo(x, y + 7); c.stroke(); };
    ticks.forEach((t, i) => {
      const x = left + i * cell, k = Math.min(t, __frames.length - 1);
      c.fillStyle = '#2a3440'; c.fillRect(x + 1, 1, cell - 2, cell - 2);
      if (__bodies[k]) c.drawImage(__bodies[k], 60, 60, 80, 80, x, 0, cell, cell);
      if (__frames[k]) c.drawImage(__frames[k], 60, 60, 80, 80, x, 0, cell, cell);
      cross(x + 120, 120, '#00ffff');
      if (__marks[k]) cross(x + (__marks[k].mx - 60) * 3, (__marks[k].my - 60) * 3, '#ff40ff');
      c.fillStyle = '#9aa8b8'; c.fillText('t' + t, x + 6, cell - 8);
    });
    (window.__rows ||= []).push(row.transferToImageBitmap());
  })()`);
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
  const rows = [];
  for (let k = 0; k < only.length; k++) {
    let r = await measure(only[k]);
    for (let tries = 0; (r.over || (r.err && !r.final)) && tries < 1; tries++) {
      if (SHEET) await writeSheets();
      await newBattle();
      r = await measure(only[k]);
    }
    const row = { id: only[k], lead: r.lead, err: r.err || (r.over ? 'battle over' : undefined) };
    if (!row.err) {
      const { from, to } = window_(r);
      // the tick the orb first reaches 90% of its size: gathered, not yet thrown
      const max = Math.max(0, ...r.curve.slice(from, to)), t = Math.max(from, r.curve.findIndex((n, i) => i >= from && n >= 0.9 * max));
      const blob = r.blobs[t], mouth = r.mouths[t];
      if (blob && to - from >= 8) {
        const dx = blob.x - mouth.x, dy = blob.y - mouth.y, ca = Math.cos(mouth.ang), sa = Math.sin(mouth.ang);
        Object.assign(row, {
          from, to, t,
          radius: +Math.sqrt(blob.n / Math.PI).toFixed(1),
          off: +Math.hypot(dx, dy).toFixed(1),
          fwd: +(dx * ca + dy * sa).toFixed(1),
          up: +(-dy).toFixed(1),
        });
      } else Object.assign(row, { from, to, noOrb: true });
      if (SHEET) {
        const at_ = row.t ?? to - 1, at = [0.3, 0.6].map((f) => Math.round(from + f * (at_ - from))).concat(at_, to + 3);
        const added = await addRow(`${row.id}\n${row.noOrb ? 'no orb' : `off ${row.off} fwd ${row.fwd} up ${row.up}`}\nr ${row.radius ?? '-'}  charge ${from}-${to}`, at);
        if (added?.err) console.error(`sheet row ${row.id}: ${added.err.slice(0, 200)}`);
      }
    }
    rows.push(row);
    if (k % 25 === 24) process.stdout.write(`${k + 1} `);
  }
  fs.writeFileSync(out, JSON.stringify(rows));
  if (SHEET) await writeSheets();
  console.log('');
  for (const r of rows.filter((x) => !x.noOrb).sort((a, b) => (b.off ?? 1e9) - (a.off ?? 1e9)))
    console.log(`${r.id.padEnd(34)} ${r.err ? r.err : `off ${String(r.off).padStart(5)} fwd ${String(r.fwd).padStart(6)} up ${String(r.up).padStart(6)} r ${r.radius}`}`);
  ws.close();
})();
