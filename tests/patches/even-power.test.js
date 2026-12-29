// Moves deal the damage their power says (engine patch 67-even-power): the kinds of a move that fell short or went over do as much as a
// kind that was right. Each is used once by the same Pokémon on a foe that stands still, in the engine, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

// [a kind that was right, the kinds patch 67 corrects]; the foe is a Water type, on which Freeze-Dry is super effective
const ALIKE = [
  ['articunoRG:Freeze-Dry', 'glalieNM:Freeze-Dry', 'laprasW1:Freeze-Dry', 'ninetalesAW1:Freeze-Dry'],
  ['manectricW1:Overheat', 'charizardM8:Overheat', 'torkoal:Overheat', 'ironMoth:Overheat'],
  ['dewgong:Drill Run', 'skarmoryM8ST:Drill Run'],
  ['suicune:Extrasensory', 'raikou:Extrasensory'],
  ['hypno:Focus Punch', 'breloomNM:Focus Punch'],
];
// [a beam that strikes five times, how far away its foe is], from near to as far as it is fired from
const CANNONS = [
  ['magnezoneD:Flash Cannon', 60, 95, 130],
  ['vanilluxe:Flash Cannon', 60, 130, 180, 240],
  ['hydreigonM8I:Flash Cannon', 60, 130, 180, 240],
];
// Thunder that never misses, as its Pokémon has Compound Eyes
const SURE_THUNDER = ['galvantula:Thunder'];
const TOLERANCE = 0.05; // (each blow is rounded by itself)

// Runs inside the page (sent as source text): the damage of each kind, and the power of each blow of Graveler's and Golem's Rollout.
function measureInPage(alike, cannons) {
  const { engine, duel, play } = window;
  const use = (id, distance) => {
    const set = duel('mew', id, { chance: true }),
      hit = set.b.hit,
      powers = [];
    set.b.applyStatus = () => false; // (a burn would hurt as well)
    set.b.hit = (user, foe, move, options) => {
      if (user === set.user && !options?.dry14) powers.push(move.power);
      return hit(user, foe, move, options);
    };
    return { damage: play(set, engine.moveObj(id), distance).damage, powers };
  };
  return {
    damage: alike.map((ids) => ids.map((id) => use(id).damage)),
    cannons: cannons.map(([id, ...distances]) => distances.map((apart) => use(id, { apart }).damage)),
    rollouts: ['golemAG:Rollout', 'graveler:Rollout'].map((id) => use(id).powers),
  };
}

// Runs inside the page: which kinds of Focus Blast and Thunder strike though every throw of the dice fails, Thunder in rain as well.
async function strikeInPage() {
  const { duel, play } = window,
    { INFO } = await import('/shared/roster.js');
  const kindsOf = (name) => [
    ...new Set(Object.values(INFO).flatMap(({ pool = [] }) => pool.filter((move) => move.name === name).map(({ id }) => id))),
  ];
  const strikes = (id, weather) => {
    const set = duel('mew', id, { chance: false });
    if (weather) set.b.rk.weather = { kind: weather, until: set.b.tick + 1000 };
    return play(set, set.moves[0]).damage > 0;
  };
  const tryAll = (name, weather) => {
    const all = kindsOf(name);
    return { count: all.length, struck: all.filter((id) => strikes(id, weather)) };
  };
  return { focusBlast: tryAll('Focus Blast'), thunder: tryAll('Thunder'), thunderInRain: tryAll('Thunder', 'rain') };
}

test('a move misses by dice as often whoever uses it: Focus Blast never, Thunder except in rain', { timeout: 5 * 60_000 }, async (t) => {
  const server = await startTestServer();
  t.after(() => server.stop());
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(`${server.url}/manifest.json`);
  await page.evaluate(`(${setUpDuels})(["mew"], ["slowbro"])`);
  const { focusBlast, thunder, thunderInRain } = await page.evaluate(`(${strikeInPage})()`);
  assert.ok(focusBlast.count > 10 && thunder.count > 10, `${focusBlast.count} and ${thunder.count} kinds`);
  assert.strictEqual(focusBlast.struck.length, focusBlast.count, `Focus Blast that strikes: ${focusBlast.struck}`);
  assert.deepStrictEqual(thunder.struck, SURE_THUNDER);
  assert.strictEqual(thunderInRain.struck.length, thunderInRain.count, `Thunder that strikes in rain: ${thunderInRain.struck}`);
  assert.deepStrictEqual(page.pageErrors, []);
});

test('moves deal the damage their power says', { timeout: 5 * 60_000 }, async (t) => {
  const server = await startTestServer();
  t.after(() => server.stop());
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(`${server.url}/manifest.json`);
  await page.evaluate(`(${setUpDuels})(["mew"], ["slowbro"])`);
  const { damage, cannons, rollouts } = await page.evaluate(`(${measureInPage})(${JSON.stringify(ALIKE)}, ${JSON.stringify(CANNONS)})`);

  ALIKE.forEach(([right, ...others], n) => {
    const [expected, ...actual] = damage[n];
    assert.ok(expected > 0, `${right} hits`);
    others.forEach((id, i) => {
      const ratio = actual[i] / expected;
      assert.ok(Math.abs(ratio - 1) <= TOLERANCE, `${id} deals ${actual[i]}, ${right} ${expected} (${ratio.toFixed(2)} times)`);
    });
  });
  cannons.forEach(([near, ...further], n) => {
    for (const far of further) assert.ok(Math.abs(far / near - 1) <= TOLERANCE, `${CANNONS[n]} px away deals ${[near, ...further]}`);
  });
  assert.deepStrictEqual(
    rollouts,
    [
      [30, 50, 70, 90, 120],
      [30, 50, 70, 90, 120],
    ],
    'both Rollouts climb alike',
  );
  assert.deepStrictEqual(page.pageErrors, []);
});
