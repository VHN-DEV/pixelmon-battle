// ENERGY as a rule of its own (engine patch 74-energy): what moves, Guard and Dodge cost, how it drains and comes back, and what the
// computer makes of it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/74-energy/prelude.js'), 'utf8');
const NAMES =
  'pbEnergyCost, pbEnergyOf, pbEnergyFor, pbPaysFor, pbEnergyWaits, pbMayPlan, pbEnergyMoves, pbEnergyTick, pbPaysReflex, pbEarnsReflex, pbMisses, pbFreshness';
// (O: the engine's middle of a Pokémon's body)
const E = new Function('O', `${source}\nreturn { ${NAMES} };`)(() => ({ x: 0, y: 0 }));

const EMBER = { name: 'Ember', cat: 'spec', cooldown: 120 };
const HYPER_BEAM = { name: 'Hyper Beam', cat: 'spec', cooldown: 660 };
const battle = (usesEnergy = true) => {
  const said = [];
  return { pbUsesEnergy: usesEnergy, tick: 1000, said, text: (x, y, text) => said.push(text) };
};

test('a move costs by its cooldown, within bounds; a status move half', () => {
  const costOf = (cat, seconds) => E.pbEnergyCost({ cat, cooldown: seconds * 60 });
  assert.deepStrictEqual([costOf('spec', 2), costOf('phys', 6), costOf('spec', 11), costOf('spec', 167)], [15, 50, 80, 80]);
  assert.deepStrictEqual([costOf('status', 8), costOf('stat', 25)], [30, 40]);
  assert.strictEqual(E.pbEnergyCost({ cat: 'spec' }), 10, 'one without a cooldown');
});

test('a move takes its cost, which comes back by itself; one too dear does not begin', () => {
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

test('on the bench it comes back twice as fast', () => {
  const b = battle(),
    seat = {},
    [first, second] = [{}, {}];
  E.pbEnergyTick(b, [[seat, first]]);
  E.pbPaysFor(b, first, HYPER_BEAM);
  b.tick += 60;
  E.pbEnergyTick(b, [[seat, second]]);
  b.tick += 120;
  assert.strictEqual(Math.round(E.pbEnergyOf(b, first)), 70, 'a second on the field, two on the bench');
  E.pbEnergyTick(b, [[seat, first]]);
  b.tick += 60;
  assert.strictEqual(Math.round(E.pbEnergyOf(b, first)), 80, 'out again');
  assert.strictEqual(E.pbEnergyOf(b, second), 100);
});

test('Guard and Dodge take a little, and give more back when an attack is stopped or missed, once each', () => {
  const b = battle(),
    f = {};
  E.pbPaysFor(b, f, HYPER_BEAM);
  E.pbPaysReflex(b, f);
  assert.strictEqual(E.pbEnergyOf(b, f), 10);
  E.pbMisses(b, f);
  assert.strictEqual(E.pbEnergyOf(b, f), 10, 'missed without a leap');
  f.dodgedFrom = { owner: {}, until: b.tick + 20 };
  E.pbMisses(b, f);
  E.pbMisses(b, f);
  assert.strictEqual(E.pbEnergyOf(b, f), 30);
  assert.deepStrictEqual(b.said, ['+20 ENERGY']);
  f.dodgedFrom = { owner: {}, until: b.tick - 1 };
  E.pbMisses(b, f);
  assert.strictEqual(E.pbEnergyOf(b, f), 30, 'missed long after the leap');
});

test('Guard and Dodge wait until they can be paid', () => {
  const b = battle(),
    f = { pbEnergy: { left: 9, at: b.tick } },
    seat = { guardReady: 1e9, dodgeReady: 3 };
  E.pbEnergyTick(b, [[seat, f]]);
  assert.ok(seat.dodgeReady > b.tick);
  assert.strictEqual(seat.guardReady, 1e9, 'the engine: while a guard is up');
  b.tick += 10;
  E.pbEnergyTick(b, [[seat, f]]);
  assert.ok(seat.dodgeReady <= b.tick);
});

test('the computer would rather have a full Pokémon out', () => {
  const b = battle();
  const freshness = (left) => E.pbFreshness({ b, pbEnergy: { left, at: b.tick } });
  assert.deepStrictEqual([freshness(0), freshness(50), freshness(100)], [-0.5, 0, 0.5]);
});

test('without the switch there is no energy', () => {
  const b = battle(false),
    f = {},
    likes = { approach: 1 };
  assert.ok(E.pbPaysFor(b, f, HYPER_BEAM) && E.pbPaysFor(b, f, HYPER_BEAM));
  assert.deepStrictEqual([f, E.pbEnergyFor(b, f, HYPER_BEAM), E.pbMayPlan(b, f, HYPER_BEAM, 'punish')], [{}, 1, true]);
  E.pbEnergyMoves(b, f, {}, likes);
  assert.strictEqual(likes.approach, 1);
  const seat = {};
  f.dodgedFrom = { until: b.tick };
  E.pbEnergyTick(b, [[seat, f]]);
  E.pbPaysReflex(b, f);
  E.pbMisses(b, f);
  assert.deepStrictEqual([seat, f.pbEnergy, b.said, E.pbFreshness({ b })], [{}, undefined, [], 0]);
});

// Runs inside a page (sent as source text): the computer fights itself with energy on; what each move, Guard and Dodge took is
// compared with what its button says it costs.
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
    left = (f) => engine.pbEnergyOf(b, f),
    { text } = b;
  let [moves, reflexes, earned, least] = [0, 0, 0, 100];
  b.text = function (x, y, said, ...how) {
    if (said === '+20 ENERGY') earned++;
    return text.call(this, x, y, said, ...how);
  };
  while (!b.done && b.frame < 60 * 90) {
    const logged = b.actionLog.length,
      before = b.fighters.map((f) => [f, left(f)]),
      earnedBefore = earned;
    engine.stepRanked(b, []);
    for (const { side, name, kind } of b.actionLog.slice(logged)) {
      const isReflex = name === 'guard' || name === 'dodge';
      if (kind !== 'move' && !isReflex) continue;
      const [f, had] = before[side],
        cost = isReflex ? engine.PB_ENERGY.reflex.costs : engine.moveStatus(b, side).find((move) => move.name === name).cost;
      if (isReflex) reflexes++;
      else moves++;
      least = Math.min(least, f.pbEnergy.left);
      if (earned === earnedBefore && Math.abs(had - cost - left(f)) > 0.5) wrong.push([name, cost, had, left(f)]);
    }
  }
  return { moves, reflexes, earned, wrong, least };
}

test('in a battle every move, Guard and Dodge that begins is paid for', { timeout: 3 * 60_000 }, async (t) => {
  const server = await startTestServer();
  t.after(() => server.stop());
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(`${server.url}/roster.json`);
  const { moves, reflexes, earned, wrong, least } = await page.evaluate(`(${fightInPage})()`);
  assert.deepStrictEqual(wrong, []);
  assert.ok(moves > 10, `${moves} moves`);
  assert.ok(reflexes > 0 && earned > 0, `${reflexes} times Guard or Dodge, ${earned} of them worth it`);
  assert.ok(least >= 0, `${least} left`);
  assert.deepStrictEqual(page.pageErrors, []);
});
