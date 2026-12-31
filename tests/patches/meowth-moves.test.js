// Meowth's looks of its moves, Kanto's and Alola's (engine patch 115-meowth-moves) in the engine, in headless Chrome: they hit as hard and do
// the same as the engine's; all but those it does asleep are played in its sheets' poses; all of them end and leave it as it was, also when
// they are broken off midway. And the two moves the engine lacked, Screech and Fling.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const ANIMS = require('../../public/adventure/anims.json');
const POSES = ANIMS['0052s'].anims;
const SPECIES = require('../../public/adventure/species.json');
const FORMS = ['meowth', 'meowthalola'];
const POOLS = Object.fromEntries(FORMS.map((form) => [form, SPECIES[form].pool.map(({ name }) => name)]));
const NEW = ['Screech', 'Fling'];
const DRAWN = ['Pay Day', 'Fury Swipes', 'Taunt'];
/** Those that stay as the engine has them: it does them asleep. */
const KEPT = ['Rest', 'Sleep Talk'];
/** All a form does awake; Fake Out first, as it works only just after Meowth has come out. */
const playedBy = (form) => ['Fake Out', ...POOLS[form].filter((name) => !['Fake Out', ...KEPT].includes(name))];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/115-meowth-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_NY_LOOKS', 'PB_NY_STOPS', 'pbZrActing', 'pbTkAtBlow', `${source}; return PB_NY_ACTS;`)(
  {},
  {},
  ...Array(2).fill(() => {}),
);
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

// Runs inside the page (sent as source text): each new move from near and far: what it does to the foe, and how high up the user has been.
function newInPage(form, names) {
  const { duel, start, poolOf } = window;
  return names.map((name) =>
    [60, 120, 180].map((apart) => {
      const { b, user, foe, moves } = duel(form, poolOf(form).find((move) => move.name === name).id);
      Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + apart, y: user.y });
      let high = 0,
        blows = 0,
        hp = foe.hp;
      start(b, user, foe, moves[0]);
      for (let i = 0; user.action && i < 400; i++) {
        b.step();
        high = Math.max(high, user.z);
        if (foe.hp < hp) blows++;
        hp = foe.hp;
      }
      return { ended: !user.action, blows, high, isDown: user.z < 1, defense: foe.stages?.def || 0 };
    }),
  );
}

test('the parts of poses that act out a move are there, and every move they have is drawn, acted out or kept', () => {
  const lengths = (sheet) => Object.entries(ANIMS[sheet].anims).map(([pose, { durations }]) => [pose, durations]);
  assert.deepEqual(lengths('0052-0001s'), lengths('0052s'), 'both have the same poses');
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of Object.values(moveActs).flat().filter(Boolean)) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act))
        assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  const known = new Set([...NEW, ...DRAWN, ...Object.keys(ACTS), ...KEPT]);
  for (const form of FORMS)
    assert.deepEqual(
      POOLS[form].filter((name) => !known.has(name)),
      [],
      form,
    );
  const used = new Set(Object.values(POOLS).flat());
  assert.deepEqual(
    [...known].filter((name) => !used.has(name)),
    [],
  );
});

test("Meowth's looks of its moves", { timeout: 900000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async (...forms) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(forms)}, ["slowbro"])`);
    return page;
  };
  const playsThem = async (form, names) => {
    const page = await duels(form),
      { missing, moves } = (await page.evaluate(`(${playAll})(["${form}"], ["${form}"], ${JSON.stringify(names)})`))[form];
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
      assert.ok(
        poses.some((pose) => pose in POSES),
        `${name}: ${poses}`,
      );
      if (['Fling', 'Pay Day', 'Fury Swipes'].includes(name)) assert.ok(damage > 0, `${name} strikes`);
      assert.equal(own, [...NEW, ...DRAWN].includes(name), `${name} is drawn anew`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  try {
    // (the Alolan one: what the other has not)
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      await Promise.all(parts(playedBy('meowth'), 2).map((names) => playsThem('meowth', names)));
      const others = playedBy('meowthalola').filter((name) => !POOLS.meowth.includes(name) || DRAWN.includes(name));
      await Promise.all(parts(others, 4).map((names) => playsThem('meowthalola', names)));
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels('meowth'),
        compared = await page.evaluate(`(${compareLooks})("meowth", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          // (five coins for the engine's eight: each blow is rounded by itself)
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(6, damage * 0.03), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.deepEqual(page.pageErrors, []);
    });

    for (const form of FORMS)
      await t.test(`${form}: Screech lowers Defense by two, Fling is three bombs from up in the balloon, near and far`, async () => {
        const [screech, fling] = await (await duels(form)).evaluate(`(${newInPage})("${form}", ${JSON.stringify(NEW)})`);
        for (const { ended, blows, defense } of screech) assert.deepEqual([ended, blows, defense], [true, 0, -2]);
        for (const { ended, blows, high, isDown } of fling) {
          assert.deepEqual([ended, blows, isDown], [true, 3, true]);
          assert.ok(high > 40, `${high} px up`);
        }
      });

    await t.test('the Galarian Meowth, which no sheet draws, keeps the looks everybody has', async () => {
      const page = await duels('meowthgalar'),
        { moves } = (await page.evaluate(`(${playAll})(["meowthgalar"], [], ["Pay Day", "Slash", "Taunt"])`)).meowthgalar;
      for (const [name, { ended, poses }] of Object.entries(moves)) {
        assert.ok(ended, `${name} ends`);
        assert.ok(!poses.some((pose) => pose in POSES), `${name}: ${poses}`);
      }
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
