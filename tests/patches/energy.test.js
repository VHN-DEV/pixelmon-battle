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
  'pbEnergyCost, pbEnergyOf, pbEnergyFor, pbPaysFor, pbEnergyWaits, pbMayPlan, pbEnergyMoves, pbEnergyTick, pbPaysReflex, pbEarnsReflex, pbMisses, pbFreshness, pbGuards, pbGuardStops, pbPowerOf, pbLeaps, pbActs, PB_FEAT_SOUNDS';
// (O: the engine's middle of a Pokémon's body; v0: its colours of effects; from other patches: when a move is let go, one step of it)
const E = new Function('O', 'v0', 'pbFiresAfter', 'pbActInSpace', `${source}\nreturn { ${NAMES} };`)(
  () => ({ x: 0, y: 0 }),
  {},
  (move) => move.windup,
  (f) => f.action.next(),
);

const EMBER = { name: 'Ember', cat: 'spec', cooldown: 120 };
const HYPER_BEAM = { name: 'Hyper Beam', cat: 'spec', cooldown: 660 };
const battle = (usesEnergy = true) => {
  const said = [],
    none = () => {};
  return {
    pbUsesEnergy: usesEnergy,
    tick: 1000,
    said,
    heard: [],
    text: (x, y, text) => said.push(text),
    rng: { chance: (share) => share >= 1 },
    ...{ vrng: { range: () => 0 }, fx: { add: none }, flash: none, visual: none, glint: none },
    sfx(name) {
      this.heard.push(name);
    },
    abort: (f) => (f.action = null),
  };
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

/** A guard that goes up so many ticks before the blow; seat: whose. */
function guardedBlow(b, seat, ticks) {
  const f = { x: 0, y: 0, radius: 10, pbEnergy: { left: 50, at: b.tick } },
    move = { name: 'Slam', power: 80 },
    user = { x: 20, y: 0, radius: 10, kvx: 0, kvy: 0, action: {}, actionIsMove: true, lastMove: move };
  E.pbGuards(b, f, seat);
  b.tick += ticks;
  E.pbGuardStops(b, f, user, move);
  return { f, user };
}

test('a guard of the last moment is perfect: it gives more, and its attacker reels', () => {
  const pressed = (b) => ({ manual: true, pbPressed: b.tick }),
    [late, early] = [battle(), battle()];
  const { user } = guardedBlow(late, pressed(late), 9);
  assert.deepStrictEqual(late.said, ['+40 ENERGY']);
  assert.ok(user.action, 'not in the middle of its own blow');
  E.pbEnergyTick(late, [[{}, user]]);
  assert.deepStrictEqual([user.action, user.stagger > 30, user.kvx > 0], [null, true, true]);
  const other = guardedBlow(early, pressed(early), 10);
  E.pbEnergyTick(early, [[{}, other.user]]);
  assert.deepStrictEqual([early.said, !!other.user.action], [['+20 ENERGY'], true]);
});

test('an attacker that is at its next move already does not reel', () => {
  const b = battle(),
    { user } = guardedBlow(b, { manual: true, pbPressed: b.tick }, 5);
  user.lastMove = { name: 'Tackle' };
  E.pbEnergyTick(b, [[{}, user]]);
  assert.ok(user.action && !user.stagger);
});

test("the computer's guards are perfect only now and then, by its level", () => {
  const b = battle(),
    shares = [];
  b.rng.chance = (share) => (shares.push(share), false);
  for (const seat of [{ bot: false }, { bot: true, level: 1 }, { bot: true, level: 6 }, { bot: false, pbPressed: b.tick - 200 }])
    guardedBlow(b, seat, 0);
  assert.deepStrictEqual(shares, [0.2, 0, 0.7, 0.2]);
  assert.deepStrictEqual([...new Set(b.said)], ['+20 ENERGY']);
});

/** A leap aside that begins so many ticks before the blow, and what is said as it misses; seat: whose. */
function leaptBlow(b, seat, isPressed, ticks) {
  const f = { x: 0, y: 0, z: 0, radius: 10, pbEnergy: { left: 50, at: b.tick }, ai: { nextAttack: 1e9 }, afterimage: () => {} };
  E.pbLeaps(b, f, seat, isPressed);
  f.dodgedFrom = { owner: {}, until: b.tick + 36 };
  b.tick += ticks;
  return { f, says: E.pbMisses(b, f) };
}

test('a dodge is perfect while it is still in its leap: it gives more, and the next attack is let go in half the time', () => {
  const [late, early] = [battle(), battle()],
    { f, says } = leaptBlow(late, {}, true, 11);
  assert.deepStrictEqual([says, late.said, f.pbFeats], ['PERFECT DODGE!', ['+40 ENERGY'], { dodge: 1 }]);
  assert.strictEqual(f.ai.nextAttack, 1e9, 'the player strikes back by hand');
  const other = leaptBlow(early, {}, true, 12);
  assert.deepStrictEqual([other.says, early.said, other.f.pbFeats], [undefined, ['+20 ENERGY'], undefined]);

  const slam = { name: 'Slam', cat: 'phys', cooldown: 240, power: 80, windup: 20 };
  const stepsIn = (ticks) => {
    let steps = 0;
    Object.assign(f, { b: late, actionIsMove: true });
    f.action = (function* () {
      for (;;) yield steps++;
    })();
    for (const end = late.tick + ticks; late.tick < end; late.tick++) E.pbActs(f);
    return steps;
  };
  late.tick += 60;
  E.pbPaysFor(late, f, slam);
  assert.strictEqual(stepsIn(20), 30, 'let go after 10 ticks, then as fast as ever');
  E.pbPaysFor(late, f, slam);
  assert.strictEqual(stepsIn(20), 20, 'only the next one');
});

test('the computer strikes back at once after a perfect dodge, and has one only now and then', () => {
  const b = battle();
  b.rng.chance = (share) => share === 0.35;
  const { f, says } = leaptBlow(b, { bot: true, level: 4 }, false, 3);
  assert.deepStrictEqual([says, f.ai.nextAttack - b.tick], ['PERFECT DODGE!', 11]);
  assert.strictEqual(leaptBlow(b, { bot: true, level: 3 }, false, 3).says, undefined);
});

test('each feat is counted, and has sounds of its own that are there', () => {
  const b = battle(),
    slam = { name: 'Slam', cat: 'phys', cooldown: 240, power: 80 },
    { f } = guardedBlow(b, { manual: true, pbPressed: b.tick }, 5);
  b.tick += 9999;
  E.pbPaysFor(b, f, slam);
  b.tick += 9999;
  E.pbPaysFor(b, f, slam);
  assert.deepStrictEqual(f.pbFeats, { guard: 1, full: 2 });
  const { sfx } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/audio/manifest.json'), 'utf8')),
    sounds = Object.values(E.PB_FEAT_SOUNDS).map((feat) => feat.map(([name]) => name));
  assert.deepStrictEqual(b.heard, [sounds[0], sounds[1], sounds[1]].flat());
  assert.strictEqual(new Set(sounds.flat()).size, sounds.flat().length);
  assert.deepStrictEqual(
    sounds.flat().filter((name) => !sfx.includes(name)),
    [],
  );
});

test('an attack that begins with all of the energy hits harder, wherever it lands later', () => {
  const b = battle(),
    f = {},
    slam = { name: 'Slam', cat: 'phys', cooldown: 240, power: 80 };
  E.pbPaysFor(b, f, slam);
  E.pbPaysFor(b, f, { ...slam, name: 'Tackle' });
  assert.deepStrictEqual([E.pbPowerOf(b, f, slam), E.pbPowerOf(b, f, { name: 'Tackle' })], [1.2, 1]);
  assert.deepStrictEqual(b.said, ['FULL POWER!']);
  b.tick += 200;
  E.pbPaysFor(b, f, slam);
  assert.strictEqual(E.pbPowerOf(b, f, slam), 1, 'the next one is an ordinary one again');
  b.tick += 9999;
  E.pbPaysFor(b, f, { name: 'Growl', cat: 'status', cooldown: 600, power: 0 });
  assert.strictEqual(b.said.length, 1, 'a status move has no use for it');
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
  const { f: guard, user } = guardedBlow(b, { bot: true, level: 6 }, 0);
  const { f: leap, says } = leaptBlow(b, {}, true, 0);
  assert.deepStrictEqual([leap.pbLeap, says, b.heard], [undefined, undefined, []]);
  assert.deepStrictEqual([guard.pbGuard, user.pbReels, E.pbPowerOf(b, f, HYPER_BEAM)], [undefined, undefined, 1]);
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
    if (/^\+\d+ ENERGY$/.test(said)) earned++;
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
