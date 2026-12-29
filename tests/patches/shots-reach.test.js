// Shots strike a standing foe from the very end of their range (engine/patches/38-size-logic), the ones that once did not: they fell
// short of 180 px or of a giant's edge, burst at that edge and counted it as out of reach (Fire Blast), or jumped over a small foe (a
// giant's Bullet Seed). Each is used in the engine, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Who shoots, what, and at whom
const SHOTS = [
  ['alakazam', 'alakazam:Psychic', 'lucario'],
  ['latios', 'dragapultL:Thunderbolt', 'lucario'],
  ['gastly', 'gengarD:Thunderbolt', 'wailord'],
  ['charizard', 'moltresRG:Fire Blast', 'wailord'],
  ['arcanine', 'arcanineGG48:Fire Blast', 'wailord'],
  ['arceus', 'breloomNM:Bullet Seed', 'lucario'],
];
const TRIES = 4; // (Psychic may be broken free of, a bolt goes its own way)

// Runs inside the page (sent as source text): how often each shot struck.
async function shootInPage(shots, tries) {
  const engine = await import('/engine.bundle.js'),
    roster = await import('/shared/roster.js');
  const species = await (await fetch('/adventure/species.json')).json();
  for (const key in species) roster.INFO[key] ||= species[key];
  const arena = engine.ARENAS[0].key,
    results = [];
  for (const [shooter, id, target] of shots) {
    const team = (trainer, mon, moves) => ({
      name: trainer,
      trainer,
      mons: [mon],
      moves: [moves],
      monBoons: [['ownmoves']],
      gimmick: null,
      gimmicks: [],
      bot: true,
      level: 3,
    });
    const teams = [team('red', shooter, [id]), team('blue', target, roster.INFO[target].defaults)];
    await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
    const b = engine.createBattle(await engine.loadRankedAssets([]), 11, teams, arena);
    while (b.phase !== 'fight') b.step();
    for (const f of b.fighters) f.think = () => {};
    for (let i = 0; i < 60 || (i < 600 && b.teams.some((t) => t.ctl)); i++) b.step(); // (until the trainers are done sending out)
    const [user, foe] = b.fighters,
      { minX, maxX, minY, maxY } = b.bounds,
      [move] = user.moves,
      gap = 0.97 * (move.range[1] + 0.8 * Math.max(0, foe.radius - 11)); // (to a big foe's edge: pbSpan)
    let hits = 0;
    for (let n = 0; n < tries; n++) {
      for (const f of [user, foe])
        Object.assign(f, { hp: f.maxHp, status: null, frozen: 0, stagger: 0, kvx: 0, kvy: 0, mvx: 0, mvy: 0, z: 0, vz: 0 });
      Object.assign(user, { x: (minX + maxX - gap) / 2, y: (minY + maxY) / 2, lastMove: move });
      Object.assign(foe, { x: (minX + maxX + gap) / 2, y: (minY + maxY) / 2, types: ['water'] });
      user.face(0);
      user.actionSerial = (user.actionSerial || 0) + 1; // (the engine numbers each action)
      user.action = b.pbRunMove(user, move);
      user.actionIsMove = true;
      for (let tick = 0; tick < 420 && user.action; tick++) b.step();
      if (foe.hp < foe.maxHp) hits++;
    }
    results.push({ shot: `${shooter}'s ${move.name} at ${target}, ${Math.round(gap)} px off`, range: move.range[1], hits });
  }
  return results;
}

test('a shot strikes from the end of its range', { timeout: 300_000 }, async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const results = await page.evaluate(`(${shootInPage})(${JSON.stringify(SHOTS)}, ${TRIES})`);
    assert.deepEqual(page.pageErrors, []);
    assert.equal(results.length, SHOTS.length);
    for (const { shot, range, hits } of results) {
      assert.ok(range >= 180, `${shot}: a range of ${range}`);
      assert.ok(hits > 0, `${shot}: no hit in ${TRIES} tries`);
    }
  } finally {
    await chrome.close();
    server.stop();
  }
});
