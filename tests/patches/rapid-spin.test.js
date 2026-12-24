// Both kinds of Rapid Spin hit a foe that stands still, on the smallest floor and on the largest (engine patch 51-arena-sizes): the one
// that heads straight for it, and the one that bounces, which used to need a wall close by. Each is used in the engine, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Who spins, and who waits behind it: the tallest of a battle decides how big its floor is
const TEAMS = [['squirtle'], ['squirtle', 'wailord'], ['dhelmise', 'wailord']];
const TRIES = 8;

// Runs inside the page (sent as source text).
async function spinInPage(lineups, tries) {
  const RAPID_SPIN = 'blastoise:Rapid Spin';
  const engine = await import('/engine.bundle.js'),
    roster = await import('/shared/roster.js');
  const species = await (await fetch('/adventure/species.json')).json();
  for (const key in species) roster.INFO[key] ||= species[key];
  const arena = engine.ARENAS[0].key,
    results = [];
  for (const mons of lineups) {
    const team = (trainer, mons, moves) => ({
      name: trainer,
      trainer,
      mons,
      moves,
      monBoons: mons.map(() => ['ownmoves']),
      gimmick: null,
      gimmicks: [],
      bot: true,
      level: 3,
    });
    const others = roster.INFO[mons[0]].pool.map(({ id }) => id).filter((id) => id !== RAPID_SPIN);
    const moves = mons.map((key, i) => (i ? roster.INFO[key].defaults : [RAPID_SPIN, ...others.slice(0, 3)]));
    const teams = [team('red', mons, moves), team('blue', ['lucario'], [roster.INFO.lucario.defaults])];
    await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
    const b = engine.createBattle(await engine.loadRankedAssets([]), 11, teams, arena);
    while (b.phase !== 'fight') b.step();
    for (const f of b.fighters) f.think = () => {};
    for (let i = 0; i < 60 || (i < 600 && b.teams.some((t) => t.ctl)); i++) b.step(); // (until the trainers are done sending out)
    const [user, foe] = b.fighters,
      { minX, maxX, minY, maxY } = b.bounds,
      spin = user.moves.find((m) => m.name === 'Rapid Spin');
    const [near, far] = spin.range;
    for (const kind of ['homing', 'pinball']) {
      let hits = 0;
      for (let n = 0; n < tries; n++) {
        for (const f of [user, foe])
          Object.assign(f, { hp: f.maxHp, status: null, frozen: 0, stagger: 0, kvx: 0, kvy: 0, mvx: 0, mvy: 0, z: 0, vz: 0 });
        const gap = near + ((far - near) * (n + 1)) / tries;
        Object.assign(user, { x: (minX + maxX - gap) / 2, y: (minY + maxY) / 2, lastMove: spin, forceVariant: kind });
        Object.assign(foe, { x: (minX + maxX + gap) / 2, y: (minY + maxY) / 2 });
        user.actionSerial = (user.actionSerial || 0) + 1; // (the engine numbers each action)
        user.action = b.pbRunMove(user, spin);
        user.actionIsMove = true;
        for (let tick = 0; tick < 420 && user.action; tick++) b.step();
        if (foe.hp < foe.maxHp) hits++;
      }
      results.push({ mons: mons.join(' + '), floor: b.W, kind, hits });
    }
  }
  return results;
}

test('Rapid Spin hits in both its kinds, however big the floor', { timeout: 300_000 }, async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const results = await page.evaluate(`(${spinInPage})(${JSON.stringify(TEAMS)}, ${TRIES})`);
    assert.deepEqual(page.pageErrors, []);
    assert.ok(new Set(results.map(({ floor }) => floor)).size > 1, 'on floors of more than one size');
    for (const { mons, floor, kind, hits } of results) assert.equal(hits, TRIES, `${mons}, ${kind}, on a floor ${floor} px wide`);
  } finally {
    server.stop();
    await chrome.close();
  }
});
