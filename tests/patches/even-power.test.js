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
// Moves that never miss by dice, and those that do so whoever uses them; Thunder not in rain, nor Galvantula's, which has Compound Eyes
const SURE = [
  ...['Air Slash', 'Crabhammer', 'Dragon Rush', 'Focus Blast', 'Gunk Shot', 'Hammer Arm', 'Hurricane', 'Hydro Pump', 'Leaf Storm'],
  ...['Megahorn', 'Razor Shell', 'Rock Slide', 'Stone Edge', 'Toxic', 'Will-O-Wisp'],
];
const UNSURE = ['Charge Beam', 'Cross Chop', 'Thunder', 'Thunder Wave'];
const SURE_THUNDER = ['galvantula:Thunder'];
// [an attack that went past a foe standing still, how far away the foe is]
const STRAIGHT = [
  ['crobat:Air Slash', 45, 65, 90],
  ['ironJugulis:Air Slash', 45, 65, 90],
  ['alakazam:Shadow Ball', 45, 65, 90],
  ['ironJugulis:Dark Pulse', 60, 110, 170],
  ['rkMoves1127:Expanding Force', 60, 130, 210],
  ['pheromosaJJ:Bug Buzz', 60, 110, 165],
];
const TOLERANCE = 0.05; // (each blow is rounded by itself)
// [who has a look of its own of a move, the move, how far off the engine's it may be]: from near and far, on heavy and light foes, in all.
// Hyper Beam pushes its target out of the beam, which no two looks of it do to the pixel.
const OWN = [
  ['mewtwo', 'Expanding Force', TOLERANCE],
  ['delphox', 'Expanding Force', TOLERANCE],
  ['hypno', 'Expanding Force', TOLERANCE],
  ['chandelure', 'Hyper Beam', 0.12],
  ['eevee', 'Hyper Beam', 0.12],
  ...['zoroark', 'meowscarada', 'purrloin'].map((key) => [key, 'Dark Pulse', TOLERANCE]),
  ...['corviknightM', 'absolNM'].map((key) => [key, 'Air Slash', TOLERANCE]),
  ...['Close Combat', 'Superpower', 'Smack Down'].map((name) => ['machamp', name, TOLERANCE]),
  ...['sprigatito', 'rowlet'].map((key) => [key, 'Leafage', TOLERANCE]),
  ['floragato', 'Magical Leaf', TOLERANCE],
  ['meowth', 'Pay Day', 0.12], // (five coins for the engine's eight)
];
// [a move of several blows, a heavy and a light foe]: every kind of it does the same, near and far, each blow of it; a step more for the
// kinds with ten small blows, each rounded by itself. (Lava Plume is thrown where a foe is going, and Ribombee hovers to and fro.)
const EVERY_BLOW = [
  ['Air Slash', 'slowbro', 'ribombee'],
  ['Dark Pulse', 'slowbro', 'ribombee'],
  ['Lava Plume', 'slowbro', 'pikachu'],
  ['Pay Day', 'slowbro', 'pikachu'],
];
const EVERY_BLOW_TOLERANCE = 0.08;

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

// Runs inside the page: which kinds of each move strike though every throw of the dice fails, and those of Thunder that do in rain.
async function strikeInPage(names) {
  const { duel, play } = window,
    { INFO } = await import('/shared/roster.js');
  const kindsOf = (name) => [
    ...new Set(Object.values(INFO).flatMap(({ pool = [] }) => pool.filter((move) => move.name === name).map(({ id }) => id))),
  ];
  const strikes = (id, weather) => {
    const set = duel('mew', id, { chance: false });
    if (weather) set.b.rk.weather = { kind: weather, until: set.b.tick + 1000 };
    const { damage, status } = play(set, set.moves[0]);
    return damage > 0 || !!status;
  };
  const tryAll = (name, weather) => {
    const all = kindsOf(name);
    return { all, struck: all.filter((id) => strikes(id, weather)) };
  };
  return { kinds: Object.fromEntries(names.map((name) => [name, tryAll(name)])), thunderInRain: tryAll('Thunder', 'rain') };
}

// Runs inside the page: the damage of each attack from each distance, each of the ways it can go (the throw that picks one: 0, .5, .999).
function flyInPage(attacks) {
  const { duel, play } = window;
  return attacks.map(([id, ...distances]) =>
    distances.map((apart) =>
      [0, 0.5, 0.999].map((throwOfWay) => {
        const set = duel('mew', id, { chance: false });
        set.b.rng.next = () => throwOfWay;
        return play(set, set.moves[0], { apart }).damage;
      }),
    ),
  );
}

// Runs inside the page: the damage each look of its own does in all, and the engine's of the same move.
function compareOwnInPage(own) {
  const { engine, duel, play, poolOf } = window;
  return own.map(([key, name]) => {
    const { id } = poolOf(key).find((move) => move.name === name);
    return [false, true].map((isOwn) => {
      let damage = 0;
      for (const foe of ['slowbro', 'pikachu', 'ribombee'])
        for (const apart of [60, 120, 180]) {
          const set = duel(key, id, { foes: [foe], chance: false });
          damage += play(set, isOwn ? set.moves[0] : engine.moveObj(id), { apart }).damage;
        }
      return damage;
    });
  });
}

// Runs inside the page: the damage of every kind of a move, on each foe, near and far, started as a battle starts it.
async function strikeAllInPage(name, ...foes) {
  const { duel, play } = window,
    { INFO } = await import('/shared/roster.js');
  window.start = (b, user, foe, move) => {
    Object.assign(user, { lastMove: move, actionSerial: (user.actionSerial || 0) + 1, action: b.pbRunMove(user, move), actionIsMove: true });
    user.lastUsed[move.name] = b.tick;
  };
  const kinds = [...new Set(Object.values(INFO).flatMap(({ pool = [] }) => pool.filter((move) => move.name === name).map(({ id }) => id)))];
  return kinds.map((id) => ({
    id,
    damage: foes.map((foe) =>
      [60, 175].map((apart) => {
        const set = duel('mew', id, { foes: [foe], chance: false });
        return play(set, set.moves[0], { apart }).damage;
      }),
    ),
  }));
}

for (const [name, ...foes] of EVERY_BLOW)
  test(`every blow of ${name} lands on a foe that stands still, near and far`, { timeout: 5 * 60_000 }, async (t) => {
    const server = await startTestServer();
    t.after(() => server.stop());
    const chrome = await launchChrome();
    t.after(() => chrome.close());
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["mew"], ["slowbro", "pikachu", "ribombee"])`);
    const kinds = await page.evaluate(`(${strikeAllInPage})(${JSON.stringify([name, ...foes]).slice(1, -1)})`);
    const whole = foes.map((foe, n) => Math.max(...kinds.flatMap(({ damage }) => damage[n])));
    for (const { id, damage } of kinds)
      damage.forEach((ofFoe, n) =>
        ofFoe.forEach((dealt, far) =>
          assert.ok(dealt > whole[n] * (1 - EVERY_BLOW_TOLERANCE), `${id} deals ${dealt} of ${whole[n]} to ${foes[n]} ${far ? 175 : 60} px away`),
        ),
      );
    assert.deepStrictEqual(page.pageErrors, []);
  });

test('a look of its own is as strong as the move is for everybody, near and far', { timeout: 5 * 60_000 }, async (t) => {
  const server = await startTestServer();
  t.after(() => server.stop());
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(`${server.url}/manifest.json`);
  const users = [...new Set(OWN.map(([key]) => key))];
  await page.evaluate(`(${setUpDuels})(${JSON.stringify(users)}, ["slowbro", "pikachu", "ribombee"])`);
  const compared = await page.evaluate(`(${compareOwnInPage})(${JSON.stringify(OWN)})`);
  OWN.forEach(([key, name, tolerance], n) => {
    const [damage, ownDamage] = compared[n];
    assert.ok(damage > 0 && Math.abs(ownDamage / damage - 1) <= tolerance, `${name} of ${key} deals ${ownDamage}, everybody's ${damage}`);
  });
  assert.deepStrictEqual(page.pageErrors, []);
});

test('a move misses by dice as often whoever uses it, and never past a foe that stands still', { timeout: 5 * 60_000 }, async (t) => {
  const server = await startTestServer();
  t.after(() => server.stop());
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(`${server.url}/manifest.json`);
  await page.evaluate(`(${setUpDuels})(["mew"], ["slowbro"])`);
  const { kinds, thunderInRain } = await page.evaluate(`(${strikeInPage})(${JSON.stringify([...SURE, ...UNSURE])})`);
  for (const name of SURE) {
    assert.ok(kinds[name].all.length > 1, `${name}: ${kinds[name].all}`);
    assert.deepStrictEqual(kinds[name].struck, kinds[name].all, `the kinds of ${name} that strike`);
  }
  for (const name of UNSURE) {
    assert.ok(kinds[name].all.length > 1, `${name}: ${kinds[name].all}`);
    assert.deepStrictEqual(kinds[name].struck, name === 'Thunder' ? SURE_THUNDER : [], `the kinds of ${name} that never miss`);
  }
  assert.deepStrictEqual(thunderInRain.struck, thunderInRain.all, 'the kinds of Thunder that strike in rain');

  const flights = await page.evaluate(`(${flyInPage})(${JSON.stringify(STRAIGHT)})`);
  STRAIGHT.forEach(([id, ...distances], n) =>
    distances.forEach((apart, i) =>
      flights[n][i].forEach((damage, way) =>
        assert.ok(damage > 100, `${id} from ${apart} px, way ${way + 1}: ${damage} (all: ${flights[n]})`),
      ),
    ),
  );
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
