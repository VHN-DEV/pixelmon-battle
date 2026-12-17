// probe-moves-index <root> [--dist] [--mutate "<from>|<to>"]: drives view3d/moves/index.js (Moves3D) over a scripted battle and
// compares the src copy with the vendor original. Both copies use the same table.js defs; every Kit draw (fx, vfx), console.warn,
// use field, count() and skip filter answer is hashed each frame, for both tables (env.blocks on and off). Each copy runs in a
// fresh tab after the same warm-up run, so state kept by shared modules starts equal. --mutate replaces text in the vendor copy
// first, to check that the probe notices a change (it must then print DIFF).
const path = require('path'),
  fs = require('fs'),
  crypto = require('crypto');
const root = process.argv[2],
  dist = process.argv.includes('--dist'),
  mutate = process.argv.includes('--mutate') ? process.argv[process.argv.indexOf('--mutate') + 1].split('|') : null;
const { launchChrome } = require(path.join(root, 'tests/browser/chrome.js'));
const { startTestServer } = require(path.join(root, 'tests/browser/test-server.js'));
const FILE = 'view3d/moves/index.js';

async function pageProbe(arg) {
  const THREE = await import('/vendor/three/three.bundle.js');
  const { MOVES3D, MOVES3D_V2 } = await import('/view3d/moves/table.js');
  const url = arg.vendor
    ? URL.createObjectURL(new Blob([arg.vendorText], { type: 'text/javascript' }))
    : location.origin + '/' + arg.file + '?probe' + (arg.q || '');
  const { Moves3D } = await import(url);
  let seed = 1;
  const realRandom = Math.random,
    realWarn = console.warn;
  Math.random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0), seed / 4294967296);
  const acc = { h: 0, n: 0 };
  const T = (v) => {
    const s = JSON.stringify(v, (k, x) =>
      typeof x === 'function' ? 'fn' : x && x.isObject3D ? 'obj:' + x.type : k !== '' && x && x.__name ? 'F:' + x.__name : x,
    );
    for (let i = 0; i < s.length; i++) acc.h = (Math.imul(acc.h, 31) + s.charCodeAt(i)) | 0;
    acc.n++;
  };
  console.warn = (...a) => T(['warn', a.map((x) => (x instanceof Error ? x.constructor.name : String(x)))]);
  // A sample of move names from both tables, so every kind of def gets started, hit, missed and ended.
  const names = [...new Set([...Object.keys(MOVES3D), ...Object.keys(MOVES3D_V2)])].filter((_, i) => i % 9 === 0);
  try {
    for (const blocks of [true, false]) {
      seed = 7;
      const fighter = (name, side, x, y) => ({
        __name: name,
        side,
        x,
        y,
        z: 0,
        bodyH: 30,
        radius: 12,
        ang: 0,
        maxHp: 120,
        hp: 100,
        scale: 1,
        hidden: false,
        fainted: false,
        types: ['fire'],
      });
      const A = fighter('A', 0, 140, 160),
        B = fighter('B', 1, 330, 150),
        C = fighter('C', 1, 300, 220);
      const battle = { frame: 0, tick: 0, fighters: [A, null, B, C], rkHits: [], rkHitN: 0, beams: [], visuals: [], fx: { list: [] } };
      const box = (draw) => {
        let b = null;
        draw({ fillRect: (x, y, w, h) => (b = [x, y, x + w, y + h]) });
        return { box: b };
      };
      const moves = new Moves3D(battle, {
        fx: { solid: (...a) => T(['solid', a]), sprite: (...a) => T(['fsprite', a]), b: battle },
        vfx: {
          sprite: (...a) => T(['sprite', a]),
          mesh: (...a) => T(['mesh', a]),
          trail: (...a) => T(['trail', a]),
          light: (...a) => T(['light', a]),
          kick: (...a) => T(['kick', a]),
          lite: false,
          env: { camera: { position: new THREE.Vector3(240, 140, 560) } },
        },
        lift3: (x, y, out) => out.set(x, 0, y),
        anchor: (f, part) => (part === 'mouth' ? null : new THREE.Vector3(f.x, 20, f.y)),
        recorder: { record: box },
        blocks,
      });
      moves.K.cam = (...a) => T(['cam', a]);
      let hitId = 0;
      for (let frame = 0; frame < names.length * 30 + 200; frame++) {
        battle.frame = battle.tick = frame;
        const slot = Math.floor(frame / 30),
          step = frame % 30,
          name = names[slot % names.length];
        // A uses the slot's move; B uses the next one every other slot; C stays idle. Odd actions: not a move, hidden, fainted.
        A.action = step < 22 ? { id: slot } : null;
        A.actionIsMove = slot % 11 !== 5;
        A.lastMove = { name, type: 'fire', cat: 'special', power: 90 };
        A.hidden = slot % 7 === 3 && step > 8 && step < 16;
        B.action = slot % 2 ? { id: 1000 + slot } : null;
        B.lastMove = { name: names[(slot + 1) % names.length], type: 'water' };
        B.fainted = slot % 13 === 12;
        A.opp = slot % 5 === 0 ? C : undefined;
        if (step === 6 || step === 12 || step === 40)
          battle.rkHits.push({ id: ++hitId, user: A, t: B, name, at: step === 12 && slot % 4 === 1 ? frame + 5 : frame, d: 30 });
        if (step === 18 && slot % 3 === 0) battle.rkHits.push({ id: ++hitId, user: A, t: B, name, at: frame, miss: true });
        if (step === 9 && slot % 2) battle.rkHits.push({ id: ++hitId, user: B, t: A, name: 'Other', at: frame, d: 10 });
        battle.beams =
          step > 4 && step < 20
            ? [
                { owner: A, alive: true, len: 40 + step },
                { owner: A, alive: step % 2, len: 90 },
              ]
            : [];
        battle.visuals = [
          { own: A, mv: name, layer: 'air', age: step, draw: (ctx, f, age) => ctx.fillRect(300 + age, 120, 30 + (f % 7), 24) },
          { own: A, mv: name, layer: 'ground', age: step, draw: (ctx) => ctx.fillRect(0, 0, 5, 5) },
          { own: A, mv: name, layer: 'air', age: step, dead: step > 15, draw: (ctx) => ctx.fillRect(10, 10, 5, 5) },
          { own: A, mv: name, layer: 'air', age: step, draw: () => {} },
        ];
        battle.fx.list = [
          { own: A, mv: name, layer: 'air', x: 310, y: 130, age: step, shape: 'glow', glow: 2, size: 9 },
          { own: A, mv: name, layer: 'ground', x: 310, y: 130, age: step },
          { own: B, mv: name, layer: 'air', x: 0, y: 0, age: step },
        ];
        moves.update();
        const last = names[(slot + names.length - 1) % names.length];
        const probes = [name, last, 'Nope'].flatMap((mv) => [
          { own: A, mv, layer: 'air', age: step, kind: 'p' },
          { own: A, mv, layer: 'ground', age: step },
          { own: B, mv, layer: 'air', age: step },
          { own: A, layer: 'air' },
        ]);
        T([
          frame,
          moves.count(),
          moves.hitSeen,
          moves.serial,
          moves.uses.map((u) => [
            u.id,
            u.f.__name,
            u.t.__name,
            u.name,
            u.start,
            u.ended,
            u.endAge,
            u.age,
            u.live,
            u.away,
            u.missed,
            u.seed,
            u.hits.map((h) => [h.id, h.n]),
            u.beam && u.beam.len,
            u.blobs.map((b) => [b.x0, b.y0, b.x1, b.y1, b.cx, b.cy, b.w, b.h]),
            u.parts.length,
            Object.keys(u.data),
          ]),
          probes.map((p) => [moves.skipVisual(p), moves.skipParticle(p), moves.skipLight(p), moves.skipGround(p)]),
          [...moves.lastUse.values()],
        ]);
      }
    }
  } finally {
    Math.random = realRandom;
    console.warn = realWarn;
  }
  return JSON.stringify({ names: names.length, n: acc.n, h: acc.h });
}

(async () => {
  const server = await startTestServer({ dist });
  const chrome = await launchChrome({ width: 1280, height: 800 });
  const pageErrors = [];
  try {
    // Vendor text with absolute imports, so the blob module resolves them to the same modules as the src copy.
    let vendorText = fs
      .readFileSync(path.join(root, 'vendor/pixelmon-battle', FILE), 'utf8')
      .replace(/"\/(view3d\/[a-zA-Z0-9/]+\.js)"/g, (m, p) => '"' + server.url + '/' + p + '"');
    if (mutate) {
      if (!vendorText.includes(mutate[0])) throw new Error('--mutate: text not found in the vendor file');
      vendorText = vendorText.replace(mutate[0], mutate[1]);
    }
    const results = {};
    let page = null;
    for (const [label, extra] of [
      ['warm', { q: 'w' }],
      ['src', {}],
      ['warm', { q: 'w' }],
      ['vendor', { vendor: true }],
    ]) {
      if (label === 'warm') {
        if (page) (pageErrors.push(...page.pageErrors), await page.close());
        page = await chrome.newPage();
        await page.goto(server.url + '/');
        await new Promise((r) => setTimeout(r, 3000));
      }
      const text = String(
        await page
          .evaluate(`(${pageProbe.toString()})(${JSON.stringify({ file: FILE, vendorText, ...extra })})`)
          .catch((e) => 'ERROR ' + e.message),
      );
      console.log(dist ? 'dist' : 'dev', label, text.slice(0, 300));
      results[label] = text;
    }
    console.log(results.src === results.vendor && results.src.startsWith('{') ? 'SAME src vs vendor' : 'DIFF src vs vendor');
    pageErrors.push(...page.pageErrors);
    console.log('errors:', pageErrors.length, JSON.stringify(pageErrors).slice(0, 300));
  } finally {
    await chrome.close();
    await server.close?.();
    server.stop?.();
  }
})();
