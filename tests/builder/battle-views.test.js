// The builder's battle settings, in headless Chrome: every battle has ENERGY and bots at their best, with no switch for either; "Góc nhìn"
// has 2.5D (the arena in depth, every Pokémon a flat card, as in the Adventure), a team with a Pokémon that has no 3D model too.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): the Pokémon goes into a 1v1 in 2.5D on the arena `theme`, then the view's button is pressed as
// often as it has views.
async function fightInPage(pokemon, theme) {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 90_000; waitedMs += 50) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (id) => document.getElementById(id);
  const press = (selector, text) => [...document.querySelectorAll(selector)].find((b) => b.textContent === text).click();
  await until(() => document.querySelector('#roster .card'));
  press('#formats button', '1v1');
  press('#views button', '2.5D');
  $('search').value = pokemon;
  $('search').dispatchEvent(new Event('input'));
  document.querySelector('#roster .card').click();
  const settings = [...document.querySelectorAll('.setuprow:not([hidden]) .setcap')].map((caption) => caption.textContent);
  await until(() => !$('findBtn').disabled);
  const maps = [...(await import('/offline/js/map-data.js')).allMaps((await import('/engine.bundle.js')).ARENAS)].filter(
    (map) => !map.field,
  );
  const { random } = Math;
  Math.random = () => (maps.findIndex((map) => map.key === theme) + 0.5) / maps.length; // (where the wheel stops)
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  Math.random = random;
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const game = await until(() => window.__game);
  const { b, teams } = game;
  const views = [];
  await until(() => b.pbIs3DView === 'cards' && b.phase === 'fight');
  const { scene, screenOf, debug } = game.render, { pos, look } = debug(); // prettier-ignore
  const seen = b.fighters.map(screenOf).map(({ x, y, behind }) => !behind && x > 0 && x < 1 && y > 0 && y < 1);
  const fogged = (Math.hypot(...pos.map((at, i) => at - look[i])) - scene.fog.near) / (scene.fog.far - scene.fog.near);
  // An effect just behind one of two that stand in a row: whose card is it drawn on?
  const [mine, foe] = b.fighters;
  const isOnItsCard = await new Promise((done) => {
    const effect = b.visual({
      layer: 'depth',
      y: () => (foe.y = mine.y) - 0.5,
      draw(context) {
        context.fillRect(foe.x - 2, foe.y - 9, 4, 4);
        if (!(context instanceof CanvasRenderingContext2D) || context.canvas.width < 100) return; // (only recorded, on none or a tiny canvas)
        const { a, e } = context.getTransform();
        effect.dead = true;
        done(Math.abs((context.canvas.width / 2 - e) / a - foe.x) < 1);
      },
    });
  });
  do {
    const shown = $('viewBtn').textContent;
    if (shown !== '2D') await until(() => game.in3d);
    await game.render.warmed?.(); // (three.js reports an error when a view goes while its materials are still being made)
    views.push(shown);
    if (shown === '2.5D') await until(() => b.pbIs3DView === 'cards');
    $('viewBtn').click();
  } while ($('viewBtn').textContent !== views[0]);
  return { settings, views, seen, isClear: fogged < 0.1, isOnItsCard, energy: b.pbUsesEnergy, botLevel: teams[1].level };
}

test('a battle in 2.5D, with energy and the bot at its best', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  const fight = async (pokemon, theme) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    const result = await page.evaluate(`(${fightInPage})('${pokemon}', '${theme}')`);
    assert.deepStrictEqual(page.pageErrors, []);
    await page.close();
    return result;
  };
  try {
    const [withModel, without] = await Promise.all([fight('charizard', 'snowbelle'), fight('fearow', 'indigo')]);
    assert.deepStrictEqual(withModel.settings, ['Đội đối thủ', 'Góc nhìn', 'Vật phẩm bổ trợ', 'Chiêu ngẫu nhiên', 'Nhạc trận']);
    assert.deepStrictEqual([withModel.energy, withModel.botLevel], [true, 5]);
    assert.strictEqual(withModel.views[0], '2.5D');
    assert.deepStrictEqual(without.views, ['2.5D', '2D']);
    assert.deepStrictEqual([withModel.isOnItsCard, without.isOnItsCard], [true, true]);
    // on a large arena, out in the snow or between the walls of a hall, both fighters are in the picture, and not lost in the fog
    for (const { seen, isClear } of [withModel, without]) assert.deepStrictEqual([seen, isClear], [[true, true], true]);
  } finally {
    await chrome.close();
    server.stop();
  }
});

// Runs inside the page: where the two sides of each of two giants are across their 2.5D picture, 0 to 1, one at each end of the arena
async function giantsInPage(mons) {
  const engine = await import('/engine.bundle.js');
  const { make3DView } = await import('/view3d/index.js');
  const arena = engine.ARENAS[0].key;
  const teams = mons.map((mon, i) => ({ name: mon, trainer: ['red', 'blue'][i], mons: [mon], gimmick: null, bot: true, level: 3 }));
  await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
  const b = engine.createBattle(await engine.loadRankedAssets([]), 1, teams, arena);
  b.pbSmartCam = true;
  const canvas = document.body.appendChild(document.createElement('canvas'));
  const view = await make3DView(canvas, b, engine, { cardsOnly: true, camera: 'broadcast', across: 480 });
  while (b.phase !== 'fight') engine.stepRanked(b, []);
  for (const fighter of b.fighters) fighter.think = () => {};
  for (let i = 0; i < 240; i++) {
    b.fighters.forEach((fighter, side) => {
      if (fighter.action) b.abort(fighter);
      Object.assign(fighter, { x: side ? b.bounds.maxX : b.bounds.minX, y: (b.bounds.minY + b.bounds.maxY) / 2, z: 0 });
    });
    engine.stepRanked(b, []);
    if (i > 120) view(); // (its camera takes a second to follow)
  }
  // (of the largest ones, the longest reach about as far to a side as they are high: half of that is body for certain)
  const sideAt = (fighter, part) => Object.create(fighter, { x: { value: fighter.x + part * fighter.bodyH } });
  return b.fighters.map((fighter) => [-0.5, 0.5].map((part) => view.screenOf(sideAt(fighter, part)).x));
}

test('giants at both ends of the arena are whole in the 2.5D picture', { timeout: 120_000 }, async (t) => {
  const server = await startTestServer();
  t.after(server.stop);
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(`${server.url}/manifest.json`);
  const sides = await page.evaluate(`(${giantsInPage})(['wailord', 'eternatus'])`);
  assert.ok(
    sides.flat().every((at) => at > 0 && at < 1),
    JSON.stringify(sides),
  );
});

// Runs inside the page: the size of a battle's 2.5D picture, 1400 px wide, when another battle (the one behind the menus) is made while it loads
async function sizeInPage() {
  const engine = await import('/engine.bundle.js');
  const { make3DView } = await import('/view3d/index.js');
  const arena = engine.ARENAS[0].key;
  const teams = ['red', 'blue'].map((trainer) => ({ name: trainer, trainer, mons: ['pikachu'], gimmick: null, bot: true, level: 3 }));
  await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
  const assets = await engine.loadRankedAssets([]);
  const [own, other] = [1, 2].map((seed) => engine.createBattle(assets, seed, teams, arena));
  Object.assign(own.rkL, { W: 1920, H: 1234 });
  engine.inArena(own);
  const canvas = document.body.appendChild(document.createElement('canvas'));
  const loading = make3DView(canvas, own, engine, { cardsOnly: true, across: 1400 });
  engine.inArena(other);
  (await loading).dispose();
  return [canvas.width, canvas.height];
}

test('a 2.5D picture has the shape of its own battle, not of one made while it loads', { timeout: 120_000 }, async (t) => {
  const server = await startTestServer();
  t.after(server.stop);
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(`${server.url}/manifest.json`);
  assert.deepStrictEqual(await page.evaluate(`(${sizeInPage})()`), [1400, 900]);
});
