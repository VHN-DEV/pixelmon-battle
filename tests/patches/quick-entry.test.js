// What makes a battle start sooner and its frames quicker (engine patches 44-quick-sheets, 47-quick-arenas and 50-quick-crowd) changes
// nothing that is seen, in headless Chrome: the sheets, the arenas and the stadium's crowd of the engine with them are those of the
// engine without them, to the last pixel and marker.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { buildEngine, loadPatches } = require('../../engine/build');

const QUICK_PATCHES = ['44-quick-sheets', '47-quick-arenas', '50-quick-crowd'];
// one of the stadium's kind, one of the newer kind, and those with an edit of their own
const ARENAS = ['cerulean', 'snowbelle', 'silverconf', 'mastery54', 'belltower', 'snowpyramid'];

// Runs inside the page (sent as source text). Names what differs between the two engines, and how the sheets were prepared.
async function compareInPage(arenas) {
  const quick = await import('/engine.bundle.js'),
    plain = await import('/engine.bundle.js?plain');
  const pixelsOf = (picture) => {
    const canvas = new OffscreenCanvas(picture.width, picture.height),
      g = canvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(picture, 0, 0);
    return g.getImageData(0, 0, canvas.width, canvas.height).data;
  };
  const isSame = (a, b) => a?.length === b?.length && a.every((value, i) => value === b[i]);

  /** Every sheet of the species: { 'Idle': [its pixels, all the rest of it as text] }, and what it was prepared with. */
  const sheetsOf = async (engine, key, dex) => {
    const { Worker } = window,
      { toBlob } = HTMLCanvasElement.prototype,
      used = { workers: 0, onPage: 0 };
    window.Worker = function (url) {
      used.workers++;
      return new Worker(url);
    };
    HTMLCanvasElement.prototype.toBlob = function (...args) {
      used.onPage++;
      return toBlob.apply(this, args);
    };
    const { anims } = (await engine.loadRankedAssets([key])).species[dex];
    Object.assign(window, { Worker });
    Object.assign(HTMLCanvasElement.prototype, { toBlob });
    return {
      used,
      sheets: Object.fromEntries(
        Object.entries(anims).map(([name, { sheet, ...rest }]) => [name, [pixelsOf(sheet), JSON.stringify(rest)]]),
      ),
    };
  };
  const ours = await sheetsOf(quick, 'ivysaur', '0002'),
    theirs = await sheetsOf(plain, 'ivysaur', '0002');
  const sheets = Object.keys(theirs.sheets).filter(
    (name) => !isSame(ours.sheets[name]?.[0], theirs.sheets[name][0]) || ours.sheets[name][1] !== theirs.sheets[name][1],
  );

  /** Every picture and table of numbers a battle holds besides its Pokémon, by the way to it: 'silverconf.heatL.crust'. */
  const layersOf = (battle) => {
    const found = new Map(),
      seen = new Set([battle, battle.assets, battle.speciesTable]),
      skipped = ['fighters', 'teams', 'rk'];
    const look = (value, path) => {
      if (!value || typeof value !== 'object' || seen.has(value)) return;
      seen.add(value);
      if (value instanceof HTMLCanvasElement) found.set(path, pixelsOf(value));
      else if (value instanceof ImageData) found.set(path, value.data);
      else if (ArrayBuffer.isView(value)) found.set(path, value);
      else if (!(value instanceof Node || value instanceof CanvasRenderingContext2D))
        for (const key of Object.keys(value)) if (!skipped.includes(key)) look(value[key], `${path}.${key}`);
    };
    look({ ...battle }, 'battle');
    return found;
  };
  /** A corner of the stadium's crowd just after a K.O., and how many of its blocks (patch 50) are not painted again in their turn. */
  const crowdOf = ({ silverconf: { crowd } }) => {
    const { cx, cy, hw, hh } = crowd.A,
      [x0, y0] = [cx + hw - 240, cy + hh - 100],
      context = Object.assign(document.createElement('canvas'), { width: 600, height: 400 }).getContext('2d', { willReadFrequently: true });
    context.translate(-x0, -y0);
    crowd.view = () => ({ x0: x0 - 24, y0: y0 - 34, x1: x0 + 624, y1: y0 + 434 }); // (with the engine's own margins)
    crowd.mood = () => ({ ex: 0.8, ko: 12, koSide: 1, fin: null });
    crowd.drawUnder(context, 1003);
    crowd.drawOver(context, 1003);
    const { data } = context.getImageData(0, 0, 600, 400),
      blocks = (crowd.pbBlocks || []).filter(({ canvas }) => canvas);
    for (let frame = 1004; frame < 1004 + blocks.length / 2; frame++) crowd.drawUnder(context, frame);
    return {
      data,
      painted: data.filter((value, i) => i % 4 === 3 && value).length,
      stale: blocks.filter(({ paintedAt }) => paintedAt === 1003).length,
    };
  };
  const teams = ['red', 'blue'].map((trainer) => ({
    name: trainer,
    trainer,
    mons: ['pikachu'],
    moves: [],
    monBoons: [[]],
    gimmick: null,
    gimmicks: [],
    bot: true,
    level: 3,
  }));
  const engineMath = Math.hypot,
    layers = [];
  let compared = 0,
    crowd;
  for (const arena of arenas) {
    const made = [];
    for (const engine of [quick, plain]) {
      await Promise.all([engine.loadRankedAssets(['pikachu']), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
      const battle = engine.createBattle(await engine.loadRankedAssets([]), 7, teams, arena);
      // (one that paints itself in its first picture)
      if (battle[arena]?.built === false) engine.makeView(document.createElement('canvas'), battle, { viewer: () => -1 })();
      const found = layersOf(battle);
      if (battle.silverconf) {
        const { data, ...rest } = crowdOf(battle);
        found.set('the crowd', data);
        if (engine === quick) crowd = rest;
      }
      made.push(found);
    }
    compared += made[1].size;
    for (const path of new Set(made.flatMap((found) => [...found.keys()])))
      if (!isSame(made[0].get(path), made[1].get(path))) layers.push(`${arena}: ${path}`);
  }
  return { used: [ours.used, theirs.used], sheets, layers, compared, crowd, mathIsBack: Math.hypot === engineMath };
}

test('sheets, arenas and the crowd made the quick way look the same', async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage(),
      plain = buildEngine(loadPatches().filter(({ name }) => !QUICK_PATCHES.includes(name)));
    page.connection.eventListeners.add(({ sessionId, method, params }) => {
      if (sessionId !== page.sessionId || method !== 'Fetch.requestPaused') return;
      const responseHeaders = [{ name: 'content-type', value: 'text/javascript' }];
      page.send('Fetch.fulfillRequest', {
        requestId: params.requestId,
        responseCode: 200,
        responseHeaders,
        body: Buffer.from(plain).toString('base64'),
      });
    });
    await page.send('Fetch.enable', { patterns: [{ urlPattern: '*/engine.bundle.js?plain' }] });
    await page.goto(`${server.url}/manifest.json`); // (any page of the game's origin)
    const { used, sheets, layers, compared, crowd, mathIsBack } = await page.evaluate(`(${compareInPage})(${JSON.stringify(ARENAS)})`);
    assert.deepStrictEqual(sheets, [], 'sheets that differ');
    assert.ok(used[0].workers > 0 && used[0].onPage === 0, `the workers prepare every sheet: ${JSON.stringify(used[0])}`);
    assert.ok(used[1].workers === 0 && used[1].onPage > 0, `the engine without the patch does not: ${JSON.stringify(used[1])}`);
    assert.deepStrictEqual(layers, [], 'layers of arenas that differ');
    assert.ok(compared > 20, `${compared} layers compared`);
    assert.ok(crowd.painted > 10000, `${crowd.painted} px of the crowd compared`);
    assert.strictEqual(crowd.stale, 0, 'blocks of the crowd that are never painted again');
    assert.ok(mathIsBack, "the engine's own Math functions are back after painting");
  } finally {
    await chrome.close();
    server.stop();
  }
});
