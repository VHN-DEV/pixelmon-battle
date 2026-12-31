// Pikachu's looks of its moves (engine patch 56-pikachu-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; and all
// of them end and leave Pikachu as it was, also when they are broken off midway, and in the forms that have none of the poses.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const { anims } = require('../../public/assets/sprites/anims.json')['0025s'];
const DRAWN = [
  'Thunderbolt', 'Thunder', 'Discharge', 'Electro Ball',
  'Volt Tackle', 'Wild Charge', 'Spark', 'Skull Bash', 'Quick Attack', 'Iron Tail', 'Nuzzle', 'Thunder Punch',
];
const ACTS = new Function('PB_PK_LOOKS', 'pbPkHasPoses', `${fs.readFileSync(path.join(__dirname, '../../engine/patches/56-pikachu-moves/acted-looks.js'), 'utf8')}; return PB_PK_ACTS;`)({});
const ACTED = Object.keys(ACTS).filter((name) => name !== 'Counter'); // (Counter waits for a blow: below)

// Runs inside the page (sent as source text): Counter, the foe striking it while it waits.
function counterInPage() {
  const { b, user, foe, moves } = window.duel('pikachu', 'lycanrocM:Counter'), poses = new Set();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 40, y: user.y });
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 400; i++) {
    b.step();
    poses.add(user.anim);
    if (i === 24) b.hit(foe, user, { name: 'Strike', type: 'normal', cat: 'phys', power: 20 }, { frac: 1, kb: 0, kbAng: 0 });
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp, held: user.freezeFrame };
}

test('the parts of poses that act out a move are there', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of Object.values(acts).flat()) {
      if (!act) continue;
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
});

test("Pikachu's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** The moves of `names`, played by `forms` in a page of its own. */
  const played = async (forms, breakers, names) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify([...forms, 'raichu'])}, ["slowbro"])`);
    const results = await page.evaluate(`(${playAll})(${JSON.stringify(forms)}, ${JSON.stringify(breakers)}, ${JSON.stringify(names)})`);
    assert.deepEqual(page.pageErrors, []);
    return { page, results };
  };
  const checkClean = (form, moves) => {
    for (const [name, { ended, state, left }] of Object.entries(moves)) {
      assert.ok(ended, `${form}: ${name} ends`);
      assert.deepEqual(state, CLEAN, `${form}: ${name} leaves it as it was`);
      for (const broken of left) assert.deepEqual(broken, CLEAN, `${form}: ${name}, broken off, leaves it as it was`);
    }
  };
  try {
    const half = Math.ceil(ACTED.length / 2);
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      const parts = await Promise.all([DRAWN, ACTED.slice(0, half), ACTED.slice(half)].map((names) => played(['pikachu'], ['pikachu'], names)));
      for (const { results } of parts) {
        const { missing, moves } = results.pikachu;
        assert.deepEqual(missing, [], 'it can learn them all');
        checkClean('pikachu', moves);
        for (const [name, { now, then, told, damage, poses }] of Object.entries(moves)) {
          assert.ok(poses.some((pose) => pose in anims), `${name}: ${poses}`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
          if (DRAWN.includes(name)) assert.ok(damage > 0, `${name} deals damage`);
        }
      }
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const { page } = await played(['pikachu'], [], []);
      const compared = await page.evaluate(`(${compareLooks})("pikachu", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([engine, own], isLucky) => {
          const { damage, gained, ...effects } = engine, { damage: ownDamage, gained: ownGained, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
          // (the engine has two versions of Thunder Punch, 10% apart: Pikachu's lies between)
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * (name === 'Thunder Punch' ? 0.06 : 0.02)), `${what}: ${ownDamage} of ${damage}`);
          assert.ok(Math.abs(gained - ownGained) <= 2, `${what}: ${ownGained} HP of ${gained}`); // (the recoil)
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.equal(await page.evaluate(`!!window.duel('raichu', 'raichu:Thunder').moves[0].pbOwnSize`), false, 'others keep the look they had');
    });

    await t.test('Counter: struck while it waits, it strikes back with its fist', async () => {
      const { page } = await played(['pikachu'], [], []), { ended, poses, damage, held } = await page.evaluate(`(${counterInPage})()`);
      assert.ok(ended && damage > 0 && held === null, `${damage} damage`);
      assert.ok(poses.includes('Brace') && poses.includes('LeanToss'), poses.join());
    });

    await t.test('its forms play them too, also those without the poses', async () => {
      const forms = ['pikachufemale', 'pikachucosplay', 'pikachulibre', 'pikachuworldcap'];
      const { results } = await played(forms, ['pikachulibre'], DRAWN);
      for (const form of forms) {
        assert.ok(Object.keys(results[form].moves).length > 5, form);
        checkClean(form, results[form].moves);
      }
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
