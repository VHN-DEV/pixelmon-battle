// ENERGY as a rule of its own (engine patch 74-energy): what moves cost, how it drains and comes back, and what the computer makes of it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/74-energy/prelude.js'), 'utf8');
const NAMES = 'pbEnergyCost, pbEnergyOf, pbEnergyFor, pbPaysFor, pbEnergyWaits, pbMayPlan, pbEnergyMoves';
const E = new Function(`${source}\nreturn { ${NAMES} };`)();

const EMBER = { name: 'Ember', cat: 'spec', cooldown: 120 };
const HYPER_BEAM = { name: 'Hyper Beam', cat: 'spec', cooldown: 660 };
const battle = (usesEnergy = true) => ({ pbUsesEnergy: usesEnergy, tick: 1000 });

test('a move costs by its cooldown, within bounds; a status move half', () => {
  const costOf = (cat, seconds) => E.pbEnergyCost({ cat, cooldown: seconds * 60 });
  assert.deepStrictEqual([costOf('spec', 2), costOf('phys', 6), costOf('spec', 11), costOf('spec', 167)], [15, 50, 80, 80]);
  assert.deepStrictEqual([costOf('status', 8), costOf('stat', 25)], [30, 40]);
  assert.strictEqual(E.pbEnergyCost({ cat: 'spec' }), 10, 'one without a cooldown');
});

test('a move takes its cost, which comes back by itself, on the bench too; one too dear does not begin', () => {
  const b = battle(),
    f = {};
  assert.strictEqual(E.pbEnergyOf(b, f), 100);
  assert.ok(E.pbPaysFor(b, f, HYPER_BEAM));
  assert.strictEqual(E.pbEnergyOf(b, f), 20);
  assert.ok(!E.pbPaysFor(b, f, HYPER_BEAM));
  assert.strictEqual(E.pbEnergyOf(b, f), 20, 'nothing taken for a move that does not begin');
  assert.strictEqual(E.pbEnergyFor(b, f, HYPER_BEAM), 0.25);
  assert.ok(E.pbPaysFor(b, f, EMBER));
  b.tick += 60;
  assert.strictEqual(Math.round(E.pbEnergyOf(b, f)), 15);
  b.tick += 60 * 60;
  assert.strictEqual(E.pbEnergyOf(b, f), 100, 'no more than all of it');
});

test('none comes back while the battle stands still', () => {
  const b = battle(),
    f = {};
  E.pbPaysFor(b, f, HYPER_BEAM);
  b.tick += 180;
  E.pbEnergyWaits(f, 180);
  assert.strictEqual(E.pbEnergyOf(b, f), 20);
  E.pbEnergyWaits({}, 180); // (one that has used nothing yet)
});

test('the computer saves up for a move it can soon pay, but not when the foe is open now', () => {
  const b = battle(),
    f = {};
  const plans = (move, mode = 'normal') => E.pbMayPlan(b, f, move, mode);
  E.pbPaysFor(b, f, HYPER_BEAM);
  assert.deepStrictEqual([plans(HYPER_BEAM), plans(EMBER), plans(EMBER, 'punish')], [false, true, true]);
  b.tick += 4 * 60;
  assert.deepStrictEqual([plans(HYPER_BEAM), plans(HYPER_BEAM, 'punish')], [true, false], 'two seconds short');
});

test('it keeps away while it is empty, and goes at a foe that is', () => {
  const b = battle(),
    [full, empty] = [{}, {}];
  E.pbPaysFor(b, empty, HYPER_BEAM);
  const wayOf = (f, foe) => {
    const likes = { approach: 1, retreat: 1 };
    E.pbEnergyMoves(b, f, foe, likes);
    return Math.sign(likes.approach - likes.retreat);
  };
  assert.deepStrictEqual([wayOf(full, empty), wayOf(empty, full), wayOf(empty, empty), wayOf(full, full)], [1, -1, 0, 0]);
});

test('without the switch there is no energy', () => {
  const b = battle(false),
    f = {},
    likes = { approach: 1 };
  assert.ok(E.pbPaysFor(b, f, HYPER_BEAM) && E.pbPaysFor(b, f, HYPER_BEAM));
  assert.deepStrictEqual([f, E.pbEnergyFor(b, f, HYPER_BEAM), E.pbMayPlan(b, f, HYPER_BEAM, 'punish')], [{}, 1, true]);
  E.pbEnergyMoves(b, f, {}, likes);
  assert.strictEqual(likes.approach, 1);
});

// Runs inside a page (sent as source text): the computer fights itself with energy on; what each move took is compared with what its
// button says it costs.
async function fightInPage() {
  const engine = await import('/engine.bundle.js'),
    { INFO } = await import('/shared/roster.js');
  const teams = [
    ['red', ['charizard', 'snorlax']],
    ['blue', ['blastoise', 'gengar']],
  ].map(([trainer, mons]) => ({
    name: trainer,
    trainer,
    mons,
    moves: mons.map((key) => INFO[key].defaults),
    gimmick: null,
    gimmicks: [],
    bot: true,
    level: 4,
  }));
  const arena = engine.ARENAS[0].key;
  await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
  const b = engine.createBattle(await engine.loadRankedAssets([]), 7, teams, arena);
  b.pbUsesEnergy = true;
  const wrong = [],
    left = (f) => (f.pbEnergy ? Math.min(100, f.pbEnergy.left + (b.tick - f.pbEnergy.at) / 6) : 100);
  let moves = 0,
    least = 100;
  while (!b.done && b.frame < 60 * 90) {
    const logged = b.actionLog.length,
      before = b.fighters.map((f) => [f, left(f)]);
    engine.stepRanked(b, []);
    for (const { side, name, kind } of b.actionLog.slice(logged)) {
      if (kind !== 'move') continue;
      const [f, had] = before[side],
        { cost } = engine.moveStatus(b, side).find((move) => move.name === name);
      moves++;
      least = Math.min(least, f.pbEnergy.left);
      if (Math.abs(had - cost - left(f)) > 0.5) wrong.push([name, cost, had, left(f)]);
    }
  }
  return { moves, wrong, least };
}

test('in a battle every move that begins is paid for', { timeout: 3 * 60_000 }, async (t) => {
  const server = await startTestServer();
  t.after(() => server.stop());
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(`${server.url}/roster.json`);
  const { moves, wrong, least } = await page.evaluate(`(${fightInPage})()`);
  assert.deepStrictEqual(wrong, []);
  assert.ok(moves > 10, `${moves} moves`);
  assert.ok(least >= 0, `${least} left`);
  assert.deepStrictEqual(page.pageErrors, []);
});
