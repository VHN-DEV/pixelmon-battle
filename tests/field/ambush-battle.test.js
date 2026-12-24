// An ambush from under the water (engine patch 77-ways-of-fighting, ambush.js; src/offline/js/field.js, wayRound) in the real engine, in
// headless Chrome: on the water field and in the pool a diver swims round its foe, comes up where that one does not look, and strikes.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

/** Runs inside the page (sent as source text): a Milotic of the computer's against a Snorlax that stands and looks one way. */
async function ambushIn(kind) {
  const engine = await import('/engine.bundle.js');
  const { INFO } = await import('/shared/roster.js');
  const { installField } = await import('/offline/js/field.js');
  const { FIELD_ARENA, FIELDS } = await import('/offline/js/field-data.js');
  const isPool = kind === 'pool';
  const side = (mon, names) => ({
    name: mon,
    trainer: 'red',
    mons: [mon],
    moves: [names.map((name) => INFO[mon].pool.find((move) => move.name === name).id)],
    monBoons: [['ownmoves']],
    gimmick: null,
    gimmicks: [],
    bot: true,
    level: 6,
  });
  const teams = Object.assign(
    [side('milotic', ['Hydro Pump', 'Scald', 'Dragon Pulse']), side('snorlax', ['Body Slam'])],
    isPool && { arenaGrowth: FIELDS.pool.arenaGrowth },
  );
  await engine.loadRankedAssets(engine.battleKeys(teams));
  if (isPool) await engine.loadArena(FIELD_ARENA);
  const battle = engine.createBattle(await engine.loadRankedAssets([]), 7, teams, isPool ? FIELD_ARENA : engine.ARENAS[0].key);
  const field = installField(battle, kind, null);
  const step = () => {
    field.tick();
    engine.stepRanked(battle, []);
  };
  for (let i = 0; i < 3000 && (battle.phase !== 'fight' || field.isChanging || battle.fighters.some((f) => f.hidden)); i++) step();
  const [diver, foe] = battle.fighters;
  const said = [];
  const { text } = battle;
  battle.text = function (x, y, words, ...rest) {
    said.push(words);
    return text.call(this, x, y, words, ...rest);
  };
  foe.think = () => {};
  // the foe swims where the water round it is most open
  const { ang } = foe;
  const isOpen = (x, y) =>
    Array.from({ length: 16 }, (_, n) => [Math.cos((n * Math.PI) / 8) * 80, Math.sin((n * Math.PI) / 8) * 80]).filter(([dx, dy]) =>
      battle.pbLakeAt(x + dx, y + dy),
    ).length;
  let [x, y, most] = [0, 0, 0];
  for (let atY = 100; atY < battle.H - 100; atY += 20)
    for (let atX = 200; atX < battle.W - 100; atX += 20)
      if (battle.pbLakeAt(atX, atY) && isOpen(atX, atY) > most) [x, y, most] = [atX, atY, isOpen(atX, atY)];
  const found = { swam: 0, struck: null };
  for (let i = 0; i < 3000 && !found.struck; i++) {
    Object.assign(foe, { x, y, ang, kvx: 0, kvy: 0, hp: foe.maxHp });
    found.swam = diver.ai.pbLurks && diver.underground ? found.swam + 1 : found.swam;
    step();
    if (!said.includes('AMBUSH!')) continue;
    const turn = Math.atan2(diver.y - y, diver.x - x) - ang;
    found.struck = {
      move: diver.lastMove?.name,
      isUp: !diver.underground,
      round: Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))),
    };
  }
  return found;
}

test('a diver swims round its foe under the water, on the water field and in the pool, and strikes from where that one does not look', async () => {
  const server = await startTestServer();
  const chrome = await launchChrome({ width: 900, height: 600 });
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    for (const kind of ['water', 'pool']) {
      const { swam, struck } = await page.evaluate(`(${ambushIn})('${kind}')`);
      const seen = `${kind}: ${JSON.stringify({ swam, struck })}`;
      assert.ok(swam > 20 && struck?.isUp && struck.move && struck.round > 1.3, seen);
    }
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
