// Hypno's looks of its moves (engine patch 125-hypno-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, but for those the site drew for it are played in its sheet's poses, and all of them end and leave it as it was, also when they
// are broken off midway.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/assets/sprites/anims.json')['0097s'].anims;
const POOL = require('../../public/roster.json').find(({ key }) => key === 'hypno').pool.map(({ name }) => name);
const NO_BLOW = ['Hypnosis', 'Disable', 'Telekinesis', 'Reflect', 'Light Screen', 'Taunt'];
const DRAWN = ['Confusion', 'Psybeam', 'Expanding Force', 'Dazzling Gleam', 'Shadow Ball', 'Psycho Cut', 'Zen Headbutt', 'Ice Punch', 'Thunder Punch', 'Fire Punch', ...NO_BLOW];
/** The engine has two versions of it, 1 and 12% paralysis or 1.1 and 20%, and the dice pick: this is as strong as they are together. */
const APART = { 'Thunder Punch': 0.06 };
/** Those that stay as they are: the site drew four for Hypno; two are done with the belly or asleep, and Draining Kiss is Comfey's own. (Counter: patch 124.) */
const KEPT = ['Psychic', 'Calm Mind', 'Focus Punch', 'Poison Gas', 'Belly Drum', 'Sleep Talk', 'Draining Kiss', 'Counter'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/125-hypno-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_HY_LOOKS', 'pbZrActing', 'pbIvAtBlow', `${source}; return PB_HY_ACTS;`)({}, () => {}, () => {});
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

test('the parts of poses that act out a move are there, and every move it has is drawn, acted out or kept', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of Object.values(acts).flat()) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual([...DRAWN, ...Object.keys(ACTS), ...KEPT].sort(), [...POOL].sort());
});

test("Hypno's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["hypno"], ["slowbro"])`);
    return page;
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', () =>
      Promise.all(parts(POOL.filter((name) => !KEPT.includes(name)), 4).map(async (names) => {
        const page = await duels(), { missing, moves } = (await page.evaluate(`(${playAll})(["hypno"], ["hypno"], ${JSON.stringify(names)})`)).hypno;
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(missing, [], 'it can learn them all');
        for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
          assert.ok(ended, `${name} ends`);
          for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
          assert.ok(poses.some((pose) => pose in POSES), `${name}: ${poses}`);
          if (DRAWN.includes(name)) assert.equal(damage > 0, !NO_BLOW.includes(name), `${name}: ${damage} damage`);
          assert.equal(own, DRAWN.includes(name), `${name} is drawn anew`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
        }
      })));

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("hypno", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * (APART[name] || 0.03)), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
}); // prettier-ignore
