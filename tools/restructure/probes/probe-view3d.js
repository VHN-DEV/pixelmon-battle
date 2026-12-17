// probe-view3d <root> [--dist] [--self] [--only <scenario>] [--loads] [--dump <tick,tick…>] [--mutate "<from>|<to>"]
// Plays real engine battles (golden scenarios) through view3d/index.js (make3DView) and compares the src copy with the vendor
// original. Per frame it samples the battle (frame, tick, stateHash), every 3rd frame the picture (a hash of the view's still()
// canvas: the 3D canvas with the 2D overlay drawn over it), every 10th frame debug(), info(), steps, courtAt, steerDir and
// screenOf; at the end dispose(). To make the pictures repeatable: Math.random, performance.now and Date.now are fixed in the page;
// the 2D canvases are CPU-backed (reading GPU-backed ones back sometimes gave part of an older frame); an image or model still
// loading after a frame is waited for before the next one; each battle of each copy runs in a fresh Chrome (after dispose() loses
// its WebGL context on purpose, Chrome may refuse the site new contexts); and a battle stops if the GPU loses the context. In dev
// mode the engine is built from engine/patches on request: if it changed between the copies, the probe says so.
// On a difference it prints which samples differ, the first one, and where Math.random calls first differ.
// --self plays the vendor copy twice (it must say SAME: the probe is deterministic here); --mutate replaces text in the vendor
// copy first (it must then say DIFF); --only plays one scenario; --loads prints files fetched, waits and slow frames per battle;
// --dump writes the pictures of those ticks as PNGs to the temp folder.
const path = require('path'),
  fs = require('fs');
const root = path.resolve(process.argv[2]),
  dist = process.argv.includes('--dist'),
  self = process.argv.includes('--self'),
  dump = process.argv.includes('--dump') ? process.argv[process.argv.indexOf('--dump') + 1].split(',').map(Number) : null,
  only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null,
  mutate = process.argv.includes('--mutate') ? process.argv[process.argv.indexOf('--mutate') + 1].split('|') : null;
const { launchChrome } = require(path.join(root, 'tests/browser/chrome.js'));
const { startTestServer } = require(path.join(root, 'tests/browser/test-server.js'));
const { SCENARIOS } = require(path.join(root, 'tests/golden/scenarios.js'));
const FILE = 'view3d/index.js';

// What the battles cover: both cameras (and a switch mid-battle), the scaled-down canvas (scale < 1), Pokémon as cards.
const RUNS = [
  // (640 ticks: on the Intel GPU this was written on, Chrome loses the WebGL context of this battle near tick 657, every run)
  { scenario: 'singles-3v3', ticks: 640, camera: 'chase', scale: 1, cardsOnly: false },
  { scenario: 'singles-mega-gmax', ticks: 900, camera: 'broadcast', scale: 0.5, cardsOnly: false, switchAt: 450 },
  { scenario: 'free-for-all', ticks: 600, camera: 'chase', scale: 0.5, cardsOnly: true },
];

// Runs inside the page (sent as source text): plays one battle through the view and returns its samples.
async function pageProbe(arg) {
  // Every image given a src from now on is tracked until it loads, so the frames can wait for it (below).
  const pendingImages = new Map(), // promise → image
    imageSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    ...imageSrc,
    set(value) {
      imageSrc.set.call(this, value);
      const loaded = new Promise((resolve) => {
        this.addEventListener('load', resolve, { once: true });
        this.addEventListener('error', resolve, { once: true });
      }).then(() => pendingImages.delete(loaded));
      pendingImages.set(loaded, this);
    },
  });
  // A fingerprint of the engine: the dev server builds it from engine/patches on request, which other work may be changing.
  const engineText = await (await fetch('/engine.bundle.js')).text();
  let engineHash = engineText.length;
  for (let i = 0; i < engineText.length; i += 3) engineHash = Math.imul(engineHash ^ engineText.charCodeAt(i), 2654435761);
  const engine = await import('/engine.bundle.js');
  const roster = await import('/roster.js');
  const url = arg.vendor
    ? URL.createObjectURL(new Blob([arg.vendorText], { type: 'text/javascript' }))
    : location.origin + '/' + arg.file + '?probe';
  const { make3DView, supported } = await import(url);
  const isSupported = supported(); // asked first, as the apps do (asked after dispose(), Chrome may refuse it the context)
  const { run } = arg,
    scenario = arg.scenario;
  let lostAt = null, // the tick at which the WebGL context was lost, if it was
    randomCalls = 0;
  const randoms = []; // Math.random calls made by each frame and the wait after it: printed on a difference, not compared
  const samples = [],
    loads = [], // [tick, what]: files fetched and slow frames while the battle plays; printed on a difference, not compared
    dumps = {}; // tick → the picture as a PNG data URL, for --dump
  const real = { random: Math.random, now: performance.now, dateNow: Date.now };
  const startedAt = performance.now();
  try {
    // the team shape tests/golden/golden.js gives the engine
    const teams = scenario.teams.map((team, index) => ({
      name: `Bot ${index}`,
      trainer: team.trainer,
      mons: team.mons,
      moves: team.mons.map((key) => roster.legalMoves(key, [])),
      monBoons: team.mons.map(() => []),
      gimmick: null,
      gimmicks: (team.stones || []).map(({ mon, form }) => ({ kind: 'mega', mon, ...(form ? { form } : {}) })),
      bot: true,
      level: 3,
      ...team.place,
    }));
    await Promise.all([
      engine.loadRankedAssets(engine.battleKeys(teams)),
      engine.loadTrainers(teams.map((team) => team.trainer)),
      engine.loadArena(scenario.arena),
    ]);
    const battle = engine.createBattle(await engine.loadRankedAssets([]), scenario.seed, teams, scenario.arena);
    // From here the page's clock and dice are fixed, so both copies see the same numbers.
    let seed = 7,
      clock = 1000;
    Math.random = () => (randomCalls++, (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0), seed / 4294967296);
    performance.now = () => clock;
    Date.now = () => 1.7e12 + clock;
    const holder = document.createElement('div'),
      canvas = document.createElement('canvas');
    holder.append(canvas);
    document.body.append(holder);
    // CPU-backed 2D canvases (the view's getContext('2d') then gets these contexts): reading a GPU-backed one back each frame
    // sometimes gave part of an older frame, in both copies alike.
    canvas.getContext('2d', { willReadFrequently: true });
    // the options src/js/main.js gives the view
    const opts = {
      viewer: () => 0,
      scale: run.scale,
      plates: () => true,
      bannerText: () => null,
      winner: () => (battle.done ? engine.winnerSide(battle) : undefined),
      camera: run.camera,
      cardsOnly: run.cardsOnly,
    };
    const view = await make3DView(canvas, battle, engine, opts);
    let seen = performance.getEntriesByType('resource').length,
      tick = 0;
    // When the GPU drops the context, the pictures from then on depend on when Chrome restores it: the battle stops there.
    holder.querySelector('canvas.c3d').addEventListener('webglcontextlost', () => (lostAt ??= tick));
    const still = view.still();
    still.getContext('2d', { willReadFrequently: true });
    await view.warmed();
    for (; tick < run.ticks && !battle.done && lostAt == null; tick++) {
      engine.stepRanked(battle, []);
      clock += 1000 / 60;
      const frameStart = real.now.call(performance);
      view();
      const frameMs = real.now.call(performance) - frameStart;
      if (frameMs > 150) loads.push([tick, 'slow frame ' + Math.round(frameMs) + ' ms']);
      samples.push(['battle ' + tick, JSON.stringify([battle.frame, battle.tick, engine.stateHash(battle)])]);
      if (tick === run.switchAt)
        samples.push(['camera', JSON.stringify([view.camera(run.camera === 'chase' ? 'broadcast' : 'chase'), view.camera()])]);
      if (tick % 3 === 0) {
        const px = new Uint32Array(still.getContext('2d').getImageData(0, 0, still.width, still.height).data.buffer);
        let h = 0;
        for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 2654435761);
        samples.push(['picture ' + tick, String(h)]);
        if (arg.dump?.includes(tick)) dumps[tick] = still.toDataURL('image/png');
      }
      if (tick % 10 === 0)
        samples.push([
          'state ' + tick,
          JSON.stringify([
            view.steps,
            view.debug(),
            view.info(),
            view.courtAt(200, 150),
            view.courtAt(-50, -50),
            view.steerDir(1, 0.5),
            battle.fighters.map((f) => f && view.screenOf(f)),
            opts.trainerHead?.(battle.fighters[0]),
          ]),
        ]);
      await new Promise((r) => setTimeout(r, 0)); // let loads that finished land between frames, as in the game
      // An image or a model still loading lands now, before the next frame, at the same frame in both copies.
      if (pendingImages.size) {
        loads.push([tick, `waited for ${pendingImages.size} images`]);
        const timeout = new Promise((resolve) => setTimeout(() => resolve('timeout'), 10000));
        while (pendingImages.size)
          if ((await Promise.race([Promise.all(pendingImages.keys()), timeout])) === 'timeout') {
            loads.push([tick, 'images still loading after 10 s: ' + [...pendingImages.values()].map((image) => image.src).join(' ')]);
            pendingImages.clear();
          }
      }
      for (const mon of view.mons.values())
        if (mon.loading) {
          loads.push([tick, 'waited for model ' + mon.key]);
          await mon.loading;
        }
      randoms.push(randomCalls);
      randomCalls = 0;
      for (const entry of performance.getEntriesByType('resource').slice(seen)) loads.push([tick, entry.name.replace(location.origin, '')]);
      seen = performance.getEntriesByType('resource').length;
    }
    view.dispose();
    samples.push(['disposed', JSON.stringify([tick, canvas.width, canvas.height, holder.children.length, canvas.className, view.is3d])]);
    holder.remove();
  } finally {
    Object.defineProperty(HTMLImageElement.prototype, 'src', imageSrc);
    Math.random = real.random;
    performance.now = real.now;
    Date.now = real.dateNow;
  }
  return JSON.stringify({
    randoms,
    supported: isSupported,
    engineHash,
    lostAt,
    samples,
    loads,
    dumps,
    seconds: Math.round((performance.now() - startedAt) / 1000),
  });
}

(async () => {
  const server = await startTestServer({ dist });
  const pageErrors = [];
  let same = true;
  try {
    // Vendor text with absolute paths, so the blob module resolves its imports to the same modules as the src copy.
    let vendorText = fs
      .readFileSync(path.join(root, 'vendor/pixelmon-battle', FILE), 'utf8')
      .replace(/"\/((?:view3d|vendor|adventure)\/[a-zA-Z0-9/._-]+\.js)"/g, (m, p) => '"' + server.url + '/' + p + '"');
    if (mutate) {
      if (!vendorText.includes(mutate[0])) throw new Error('--mutate: text not found in the vendor file');
      vendorText = vendorText.replace(mutate[0], mutate[1]);
    }
    const copies = self
      ? [
          ['vendor1', { vendor: true }],
          ['vendor2', { vendor: true }],
        ]
      : [
          ['src', {}],
          ['vendor', { vendor: true }],
        ];
    for (const run of RUNS.filter((r) => !only || r.scenario === only)) {
      const results = [];
      for (const [label, extra] of copies) {
        const chrome = await launchChrome({ width: 1280, height: 800 });
        try {
          const page = await chrome.newPage();
          await page.goto(server.url + '/manifest.json'); // any page of the site's origin, so root paths resolve; no app running
          const scenario = SCENARIOS.find((s) => s.name === run.scenario);
          const text = String(
            await page
              .evaluate(`(${pageProbe.toString()})(${JSON.stringify({ file: FILE, vendorText, run, scenario, dump, ...extra })})`)
              .catch((e) => 'ERROR ' + e.message),
          );
          pageErrors.push(...page.pageErrors);
          const result = text.startsWith('{') ? JSON.parse(text) : { error: text };
          const last = result.samples?.at(-1);
          console.log(
            dist ? 'dist' : 'dev',
            run.scenario,
            label,
            result.error || `${result.samples.length} samples, ${last[1]}, ${result.seconds} s`,
          );
          if (process.argv.includes('--loads')) console.log('  loads:', JSON.stringify(result.loads));
          for (const [tick, png] of Object.entries(result.dumps || {})) {
            const file = path.join(require('os').tmpdir(), `probe-view3d-${run.scenario}-${label}-${tick}.png`);
            fs.writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
            console.log('  wrote', file);
          }
          results.push(result);
        } finally {
          await chrome.close();
        }
      }
      const [a, b] = results;
      if (a.engineHash !== b.engineHash) {
        console.log('  the engine bundle changed between the copies (engine/patches being edited?): nothing compared; try --dist');
        same = false;
        continue;
      }
      if (a.error || b.error || !a.supported || a.lostAt != null || b.lostAt != null) {
        if (a.lostAt != null || b.lostAt != null)
          console.log(`  the WebGL context was lost (ticks ${a.lostAt}, ${b.lostAt}): nothing compared; shorten this battle in RUNS`);
        same = false;
        continue;
      }
      const randomsAt = a.randoms.findIndex((n, i) => n !== b.randoms[i]);
      if (randomsAt >= 0)
        console.log(`  Math.random calls first differ after tick ${randomsAt}: ${a.randoms[randomsAt]} / ${b.randoms[randomsAt]}`);
      const differing = a.samples.flatMap((s, i) => (JSON.stringify(s) !== JSON.stringify(b.samples[i]) ? [i] : []));
      const at = differing.length ? differing[0] : a.samples.length;
      if (!differing.length && a.samples.length === b.samples.length) continue;
      console.log(
        `  ${differing.length} samples differ: ${differing
          .slice(0, 12)
          .map((i) => a.samples[i][0])
          .join(', ')}`,
      );
      console.log(`  loads: ${JSON.stringify(a.loads).slice(0, 600)}\n  loads: ${JSON.stringify(b.loads).slice(0, 600)}`);
      same = false;
      const [x, y] = [a.samples[at] || ['(none)', ''], b.samples[at] || ['(none)', '']];
      let c = 0;
      while (c < x[1].length && x[1][c] === y[1][c]) c++;
      console.log(
        `  first difference: sample ${at} (${x[0]} / ${y[0]}) at char ${c}:\n    ${x[1].slice(Math.max(0, c - 120), c + 120)}\n    ${y[1].slice(Math.max(0, c - 120), c + 120)}`,
      );
    }
    const names = copies.map(([label]) => label).join(' vs ');
    console.log(same ? `SAME ${names}` : `DIFF ${names}`);
    console.log('errors:', pageErrors.length, JSON.stringify(pageErrors).slice(0, 300));
  } finally {
    await server.close?.();
    server.stop?.();
  }
})();
