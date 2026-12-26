// The water arena's change of field (src/offline/js/pool-change.js, engine patch 48-field-change) in the real engine, in headless Chrome:
// a battle begins on the grass; once a side has lost half its team the pitch opens and it goes on in the pool; with one Pokémon a side
// it opens before anyone comes out. Meanwhile nobody is sent out or hurt, the clock stands, and whoever is up gets to the pool in time.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

/** Runs inside the page (sent as source text): a battle on the arena until its field has changed and a while on. */
async function playInPage({ mons, upright, frozen }) {
  const engine = await import('/engine.bundle.js');
  const { installField } = await import('/offline/js/field.js');
  const { FIELD_ARENA, FIELDS } = await import('/offline/js/field-data.js');
  const { planOf } = await import('/offline/js/pool-stage.js');
  const teams = mons.map((keys, side) => ({
    name: ['red', 'blue'][side],
    trainer: ['red', 'blue'][side],
    mons: keys,
    moves: keys.map((key) => engine.legalMoves(key, [])),
    monBoons: keys.map(() => []),
    gimmick: null,
    gimmicks: [],
    bot: true,
    level: 1,
  }));
  teams.arenaGrowth = FIELDS.pool.arenaGrowth;
  if (upright) teams.arenaUpright = true;
  await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(FIELD_ARENA)]);
  const battle = engine.createBattle(await engine.loadRankedAssets([]), 7, teams, FIELD_ARENA);
  battle.pbSendOutShow = true;
  const field = installField(battle, 'pool');
  const step = () => {
    field.tick();
    engine.stepRanked(battle, []);
  };
  const isOut = (fighter) => fighter && !fighter.hidden && !fighter.fainted;
  const out = () => battle.fighters.filter(isOut);
  const found = { changesAtOnce: field.isChanging, grassFight: 0, sentOutMeanwhile: 0, hurtMeanwhile: 0, ticks: 0 };
  // on the grass, until one falls
  if (!field.isChanging) {
    for (let i = 0; i < 1500 && battle.phase !== 'fight'; i++) step();
    for (; found.grassFight < 60; found.grassFight++) step();
    found.changedEarly = field.isChanging;
    if (frozen) battle.fighters[1].frozen = 3000;
    battle.chip(battle.fighters[0], 1e6);
    for (let i = 0; i < 900 && !field.isChanging; i++) step();
  }
  const before = out(),
    hp = before.map((fighter) => fighter.hp),
    limit = battle.rk.limitFrame - battle.frame;
  let isWaiting = true;
  for (; found.ticks < 1500 && field.isChanging; found.ticks++) {
    // (held until the lights are on again, then the next ones are sent out while the last of the scene plays)
    isWaiting &&= !!battle.pbFieldHolds;
    step();
    if (isWaiting) {
      found.sentOutMeanwhile = Math.max(found.sentOutMeanwhile, out().length - before.length);
      if (before.some((fighter, i) => fighter.hp < hp[i])) found.hurtMeanwhile++;
      found.clock = battle.phase === 'fight' ? limit - (battle.rk.limitFrame - battle.frame) : 0;
    }
  }
  found.isOver = !field.isChanging;
  for (let i = 0; i < 1200 && (battle.phase !== 'fight' || out().length < 2); i++) step();
  const plan = planOf(battle);
  found.out = out().map((fighter) => fighter.name);
  found.inThePool = out().every(({ x, y }) => x > plan.pool.x0 && x < plan.pool.x1 && y > plan.pool.y0 && y < plan.pool.y1);
  found.water = !!battle.sootoisle?.isWater(plan.width / 2 + plan.long * 0.03, plan.pool.y1 - 60);
  found.left = { camera: !!battle.pbFieldCamera, overlay: !!battle.pbFieldOverlay, holds: !!battle.pbFieldHolds, cut: !!battle.cut };
  found.label = field.status().label;
  // and the battle goes on
  const at = battle.tick;
  for (let i = 0; i < 120; i++) step();
  found.goesOn = battle.tick - at;
  return found;
}

async function play(...battles) {
  const server = await startTestServer();
  const chrome = await launchChrome({ width: 900, height: 600 });
  try {
    return await Promise.all(
      battles.map(async (battle) => {
        const page = await chrome.newPage();
        await page.goto(`${server.url}/manifest.json`);
        const found = await page.evaluate(`(${playInPage})(${JSON.stringify(battle)})`);
        assert.deepStrictEqual(page.pageErrors, []);
        return found;
      }),
    );
  } finally {
    await chrome.close();
    server.stop();
  }
}

test('the grass opens to the pool once a side has lost half its team, and at once with one Pokémon a side', async () => {
  const [three, upright, one] = await play(
    { mons: [['charizard', 'snorlax', 'lapras'], ['machamp', 'gyarados', 'venusaur']], frozen: true },
    { mons: [['pikachu', 'snorlax'], ['gyarados', 'machamp']], upright: true },
    { mons: [['charizard'], ['groudon']] }, // (it makes land wherever there is water under it, also where there is none)
  );
  for (const [found, isOne] of [[three], [upright], [one, true]]) {
    const what = JSON.stringify(found);
    assert.strictEqual(found.changesAtOnce, !!isOne, what);
    if (!isOne) assert.deepStrictEqual([found.grassFight, found.changedEarly], [60, false], what);
    assert.ok(found.isOver && found.ticks > 400 && found.ticks < 900, what);
    assert.deepStrictEqual([found.sentOutMeanwhile, found.hurtMeanwhile], [0, 0], what);
    assert.ok(found.clock <= 1, what);
    assert.deepStrictEqual([found.out.length, found.inThePool, found.water, found.goesOn], [2, true, true, 120], what);
    assert.deepStrictEqual(found.left, { camera: false, overlay: false, holds: false, cut: false }, what);
  }
});
