// probe-moves <root> --file <view3d/...js> [--via <consumer.js,...>] [--dist]: drives 3D move definitions the way
// view3d/moves/index.js does (start, frame, hit, miss, end, and the hide/keep hooks) on a real Kit with recording fx and vfx,
// over three scenarios per move (hits, a miss, an early end), and compares src with the vendor original.
//   direct (no --via): the file's own defs (CUSTOM, or MOVES3D and MOVES3D_V2 for table.js), src module vs vendor blob.
//   --via: the vendor consumers' defs, with only their import of the file swapped between the src and the vendor copy.
const path = require('path'),
  fs = require('fs'),
  crypto = require('crypto');
const root = process.argv[2],
  dist = process.argv.includes('--dist');
const opt = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : null;
};
const file = opt('--file'),
  via = (opt('--via') || '').split(',').filter(Boolean);
const { launchChrome } = require(path.join(root, 'tests/browser/chrome.js'));
const { startTestServer } = require(path.join(root, 'tests/browser/test-server.js'));

async function pageProbe(arg) {
  const THREE = await import('/vendor/three/three.bundle.js');
  const { Kit } = await import('/view3d/moves/kit.js');
  const blob = (t) => URL.createObjectURL(new Blob([t], { type: 'text/javascript' }));
  const q = arg.q || '';
  const targetUrl = arg.vendor ? blob(arg.targetText) : location.origin + '/' + arg.file + '?probe' + q;
  // Each defs source: [label, module]. Consumers get the chosen copy of the file in place of their import of it.
  const sources = [];
  if (!arg.via.length) sources.push([arg.file, await import(targetUrl)]);
  for (const [name, text] of arg.via)
    sources.push([name, await import(blob(text.split('"/' + arg.file + '"').join(JSON.stringify(targetUrl))))]);
  // Defs that table.js takes as they are from a custom file are the custom files' business: there only which file and key each
  // entry comes from is recorded (customDefs maps a def to 'file:key'), plus each table's key order.
  const customDefs = new Map();
  for (const c of [
    'a',
    'b',
    'c',
    'd',
    'e',
    'f',
    'g',
    'h',
    'v2',
    'v2b',
    'famA',
    'famB',
    'famC',
    'famD',
    'famE',
    'famF',
    'famG',
    'famH',
    'rend',
  ])
    for (const [key, def] of Object.entries((await import(location.origin + '/view3d/moves/custom/' + c + '.js')).CUSTOM || {}))
      customDefs.has(def) || customDefs.set(def, c + ':' + key);
  let skipped = 0;
  let seed = 1;
  const realRandom = Math.random;
  Math.random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0), seed / 4294967296);
  const acc = () => ({ h: 0, n: 0 });
  const feed = (a, s) => {
    for (let i = 0; i < s.length; i++) a.h = (Math.imul(a.h, 31) + s.charCodeAt(i)) | 0;
    a.n++;
  };
  const ser = (v) =>
    JSON.stringify(v, (k, x) =>
      typeof x === 'function'
        ? 'fn'
        : x && x.isObject3D
          ? 'obj:' + x.type + ':' + x.name
          : k !== '' && x && x.__name
            ? 'F:' + x.__name
            : ArrayBuffer.isView(x)
              ? Array.from(x)
              : x,
    );
  const out = {};
  const thrown = {};
  try {
    for (const [label, mod] of sources) {
      const tables = mod.CUSTOM ? { CUSTOM: mod.CUSTOM } : { MOVES3D: mod.MOVES3D, MOVES3D_V2: mod.MOVES3D_V2 };
      for (const [tableName, defs] of Object.entries(tables)) {
        if (!defs) continue;
        if (!mod.CUSTOM) out[label + ':' + tableName + ':#keys'] = Object.keys(defs).join('|');
        for (const name of Object.keys(defs)) {
          const def = defs[name];
          if (!mod.CUSTOM && customDefs.has(def)) {
            skipped++;
            out[label + ':' + tableName + ':' + name] = 'custom ' + customDefs.get(def);
            continue;
          }
          const rec = acc();
          const T = (v) => feed(rec, ser(v));
          const guard = (what, f) => {
            try {
              const r = f();
              r !== undefined && T([what, r]);
            } catch (e) {
              T(['throw', what, e.constructor.name]);
              thrown[what + ' ' + e.constructor.name + ': ' + String(e.message).slice(0, 60)] =
                (thrown[what + ' ' + e.constructor.name + ': ' + String(e.message).slice(0, 60)] || 0) + 1;
            }
          };
          for (const [scenario, hitsAt, missAt, endAt, away] of [
            ['hits', [20, 34, 60], null, 100, false],
            ['miss', [20], 40, 90, false],
            ['early', [], null, 30, true],
          ]) {
            seed = 7;
            const A = {
                __name: 'A',
                x: 140,
                y: 160,
                z: 0,
                bodyH: 30,
                radius: 12,
                ang: 0.1,
                maxHp: 120,
                hp: 80,
                side: 0,
                scale: 1,
                hidden: false,
                types: ['fire'],
              },
              B = {
                __name: 'B',
                x: 330,
                y: 150,
                z: 6,
                bodyH: 40,
                radius: 16,
                ang: Math.PI,
                maxHp: 200,
                hp: 0,
                side: 1,
                scale: 1.2,
                hidden: false,
                types: ['water'],
              };
            let frameNo = 0;
            const b = { rkHits: [], fighters: [A, B], beams: [], frame: 0, visuals: [] };
            const kit = new Kit({
              fx: { solid: (...a) => T(['solid', a]), sprite: (...a) => T(['fsprite', a]), b },
              b,
              frame: () => frameNo,
              lift3: (x, y, o) => o.set(x, 0, y),
              anchor: (f, part) => (part === 'mouth' ? null : new THREE.Vector3(f.x, 20, f.y)),
              vfx: {
                sprite: (...a) => T(['sprite', a]),
                mesh: (...a) => T(['mesh', a]),
                trail: (...a) => T(['trail', a]),
                light: (...a) => T(['light', a]),
                kick: (...a) => T(['kick', a]),
                lite: false,
                env: { camera: { position: new THREE.Vector3(240, 140, 560) } },
              },
            });
            kit.cam = (...a) => T(['cam', a]);
            const use = {
              id: 1,
              f: A,
              t: B,
              name,
              move: { name, type: 'fire', cat: 'special', power: 90 },
              def,
              action: 'mv',
              start: 0,
              ended: null,
              hits: [],
              data: {},
              seed: 7919,
              blobs: [],
              parts: [],
              beam: null,
            };
            guard('start', () => def.start?.(use, kit));
            for (frameNo = 0; frameNo < 130; frameNo++) {
              b.frame = frameNo;
              use.age = frameNo;
              use.live = frameNo < endAt;
              use.away = away && frameNo > 10 && frameNo < 20;
              if (def.track) use.blobs = [{ v: {}, x0: 300, y0: 100, x1: 360, y1: 160, cx: 330, cy: 130, w: 60, h: 60 }];
              if (hitsAt.includes(frameNo)) {
                const hit = { t: B, user: A, d: 40, id: frameNo, at: frameNo, name, n: use.hits.length, crit: frameNo === 34 };
                use.hits.push(hit);
                guard('hit', () => def.hit?.(use, kit, hit));
              }
              if (frameNo === missAt)
                ((use.missed = true), guard('miss', () => def.miss?.(use, kit, { t: B, user: A, miss: true, id: frameNo, at: frameNo })));
              if (frameNo === endAt) ((use.ended = frameNo), (use.endAge = frameNo), guard('end', () => def.end?.(use, kit)));
              guard('frame', () => def.frame?.(use, kit));
              guard('run', () => kit.run());
              if (frameNo % 10 === 0) {
                const s = { mv: name, own: A, layer: frameNo % 20 ? 'air' : 'ground', age: frameNo, kind: 'p' };
                T([scenario, frameNo, Object.keys(use.data), kit.live.length]);
                guard('hide', () => [
                  def.hide,
                  def.linger,
                  def.away,
                  !!def.track,
                  def.hideLights?.(s, use),
                  def.hideParticles?.(s, use),
                  def.keep?.(s, use),
                  def.hideGround?.(s),
                ]);
              }
            }
          }
          out[label + ':' + tableName + ':' + name] = rec.n + ':' + rec.h;
        }
      }
    }
  } finally {
    Math.random = realRandom;
  }
  return JSON.stringify({ out, thrown: { ...thrown, skipped } });
}

(async () => {
  const server = await startTestServer({ dist });
  const chrome = await launchChrome({ width: 1280, height: 800 });
  const pageErrors = [];
  try {
    // Vendor text with absolute imports, except the probed file's own path (the page points that at one copy or the other).
    const vendorText = (rel, keep) =>
      fs
        .readFileSync(path.join(root, 'vendor/pixelmon-battle', rel), 'utf8')
        .replace(/"\/(vendor\/three\/[a-z0-9/.]+|view3d\/[a-zA-Z0-9/]+\.js)"/g, (m, p) =>
          p === keep ? m : '"' + server.url + '/' + p + '"',
        );
    const base = { file, targetText: vendorText(file), via: via.map((c) => [c, vendorText(c, file)]) };
    const results = {};
    // Each copy runs in a fresh tab after the same warm-up run, so the modules both share (kit, famB–famG…) start from the same state:
    // in one tab, state those modules keep between calls carried over from the src run into the vendor run.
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
        await page.evaluate(`(${pageProbe.toString()})(${JSON.stringify({ ...base, ...extra })})`).catch((e) => 'ERROR ' + e.message),
      );
      if (!text.startsWith('{')) {
        console.log(label, text.slice(0, 600));
        continue;
      }
      const parsed = JSON.parse(text);
      results[label] = parsed.out;
      label === 'src' && console.log('thrown (src):', JSON.stringify(parsed.thrown).slice(0, 700));
      console.log(
        dist ? 'dist' : 'dev',
        label,
        crypto.createHash('sha1').update(text).digest('hex').slice(0, 12),
        Object.keys(results[label]).length,
        'defs',
      );
    }
    if (results.src && results.vendor) {
      const diffs = Object.keys({ ...results.src, ...results.vendor }).filter((k) => results.src[k] !== results.vendor[k]);
      console.log(diffs.length ? 'DIFF src vs vendor: ' + diffs.slice(0, 20).join(', ') : 'SAME src vs vendor');
      const throws = Object.values(results.src).length;
      console.log(
        'defs',
        throws,
        'sample',
        Object.entries(results.src)
          .slice(0, 3)
          .map((e) => e.join('='))
          .join(' '),
      );
    }
    pageErrors.push(...page.pageErrors);
    console.log('errors:', pageErrors.length, JSON.stringify(pageErrors).slice(0, 300));
  } finally {
    await chrome.close();
    await server.close?.();
    server.stop?.();
  }
})();
