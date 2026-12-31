// Fennekin's looks of its moves (engine patch 60-fennekin-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; and all
// of them end and leave Fennekin as it was, also when they are broken off midway. Pombon has two of them, in poses of its own.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const { anims } = require('../../public/adventure/anims.json')['0653s'];
const DRAWN = ['Fire Blast', 'Flame Charge', 'Fire Spin', 'Ember', 'Will-O-Wisp', 'Light Screen', 'Iron Tail'];
const HARMLESS = ['Will-O-Wisp', 'Light Screen'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/60-fennekin-moves/other-looks.js'), 'utf8');
const ACTS = new Function('PB_FK_LOOKS', 'pbPkActing', `${source}; return PB_FK_ACTS;`)({}, () => () => {});
const ACTED = Object.keys(ACTS);

test('the parts of poses that act out a move are there', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of acts) {
      if (!act) continue;
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
});

test("Fennekin's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["fennekin", "arcanine", "pombon"], ["slowbro"])`);
    return page;
  };
  try {
    const half = Math.ceil(ACTED.length / 2);
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      await Promise.all([DRAWN, ACTED.slice(0, half), ACTED.slice(half)].map(async (names) => {
        const page = await duels();
        const { missing, moves } = (await page.evaluate(`(${playAll})(["fennekin"], ["fennekin"], ${JSON.stringify(names)})`)).fennekin;
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(missing, [], 'it can learn them all');
        for (const [name, { ended, state, left, now, then, told, damage, poses }] of Object.entries(moves)) {
          assert.ok(ended, `${name} ends`);
          assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
          for (const broken of left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
          assert.ok(poses.some((pose) => pose in anims), `${name}: ${poses}`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
          if (DRAWN.includes(name)) assert.equal(damage > 0, !HARMLESS.includes(name), `${name}: ${damage} damage`);
        }
      }));
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("fennekin", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([engine, own], isLucky) => {
          const { damage, ...effects } = engine, { damage: ownDamage, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.02), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.equal(await page.evaluate(`!!window.duel('arcanine', 'arcanineAG:Fire Spin').moves[0].pbOwnSize`), false, 'others keep the look they had');
    });

    await t.test('Pombon breathes and spits the same fire in its own poses', async () => {
      const page = await duels(), names = ['Fire Blast', 'Ember'];
      const { missing, moves } = (await page.evaluate(`(${playAll})(["pombon"], ["pombon"], ${JSON.stringify(names)})`)).pombon;
      assert.deepEqual([missing, page.pageErrors], [[], []]);
      for (const [name, { ended, own, state, left, damage, poses }] of Object.entries(moves)) {
        assert.ok(ended && own && damage > 0 && poses.includes('Shoot'), `${name}: ${damage} damage, ${poses}`);
        for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
      }
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
