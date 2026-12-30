// Zeraora's looks of its moves (engine patch 95-zeraora-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, on it and on nobody else; they are played in the sheets' poses, also those that only act out the engine's own playing (Mega
// Zeraora: in its own); all of them end and leave it as it was, also when they are broken off midway.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const ANIMS = require('../../public/adventure/anims.json'), POSES = ANIMS['0807s'].anims; // prettier-ignore
const { zeraora, zeraoramega } = require('../../public/adventure/species.json');
const POOL = zeraora.pool.map(({ name }) => name);
const NEW = ['Fury Swipes'];
const STRONG = ['Plasma Fists', 'Thunder Punch', 'Slash', 'Quick Attack', 'Spark', 'Wild Charge', 'Volt Switch', 'Discharge', 'Thunder', 'Thunderbolt', 'Electro Ball'];
const DRAWN = [...STRONG, 'Thunder Wave', 'Taunt'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/95-zeraora-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_ZE_LOOKS', 'pbZrActing', `${source}; return PB_ZE_ACTS;`)({}, () => {});
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

test('the parts of poses that act out a move are there, and every move it has but Sleep Talk is acted out', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of Array.isArray(moveActs) ? moveActs : Object.values(moveActs).flat()) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  const looks = [...NEW, ...DRAWN, ...Object.keys(ACTS), 'Sleep Talk'];
  assert.deepEqual(POOL.filter((name) => !looks.includes(name)), []);
  assert.deepEqual(looks.filter((name) => !POOL.includes(name)), []);
  assert.deepEqual(zeraoramega.pool.map(({ name }) => name).filter((name) => !looks.includes(name)), [], 'Mega Zeraora has no others');
});

test("Zeraora's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["zeraora", "zeraoramega", "heracross", "raichu"], ["slowbro"])`);
    return page;
  };
  const playsThem = async (names) => {
    const page = await duels(), plays = (form, some) => page.evaluate(`(${playAll})(["${form}"], ["zeraora"], ${JSON.stringify(some)})`); // prettier-ignore
    // (what Zeraora acts out Mega Zeraora, without the poses, plays as the engine has it)
    const played = { ...(await plays('zeraora', names)), ...(await plays('zeraoramega', names.filter((name) => !(name in ACTS)))) };
    assert.deepEqual(page.pageErrors, []);
    for (const [form, { missing, moves }] of Object.entries(played)) {
      assert.deepEqual(missing, [], `${form} can learn them all`);
      for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
        const what = `${form}: ${name}`;
        assert.ok(ended, `${what} ends`);
        for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${what} leaves it as it was`);
        if (form === 'zeraora') assert.ok(poses.some((pose) => pose in POSES), `${what}: ${poses}`);
        else assert.deepEqual(poses.filter((pose) => pose in POSES), [], `${what}: ${poses}`);
        const isDrawn = DRAWN.includes(name) || NEW.includes(name);
        if (STRONG.includes(name) || NEW.includes(name)) assert.ok(damage > 0, `${what} strikes`);
        assert.equal(own, isDrawn, `${what} is drawn anew`);
        assert.deepEqual(now, then, `${what} keeps its type, category, power and cooldown`);
        assert.deepEqual(told, now, `the pool tells what ${what} is`);
      }
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', () => Promise.all(parts(POOL.filter((name) => name !== 'Sleep Talk'), 4).map(playsThem)));

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const compare = async (names) => {
        const page = await duels(), compared = await page.evaluate(`(${compareLooks})("zeraora", ${JSON.stringify(names)})`);
        for (const [name, throws] of Object.entries(compared))
          throws.forEach(([engine, own], isLucky) => {
            const { damage, ...effects } = engine, { damage: ownDamage, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
            assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${what}: ${ownDamage} of ${damage}`);
            assert.deepEqual(ownEffects, effects, what);
          });
        return page;
      };
      // (the engine plays one of two versions of Thunder Punch: 1 and 1.1 times its power)
      const [page] = await Promise.all(parts(DRAWN.filter((name) => name !== 'Thunder Punch'), 2).map(compare));
      assert.equal(await page.evaluate(`!!window.duel('raichu', 'raichu:Volt Switch').moves[0].pbOwnSize`), false, 'others keep the look they had');
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
