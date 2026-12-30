// Luxray's looks of its moves (engine patch 109-luxray-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, those it strikes with from afar at 175 px too; all but the one it does asleep are played in its sheet's poses; all of them end
// and leave it as it was, also when they are broken off midway.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/assets/sprites/anims.json')['0405s'].anims;
const POOL = require('../../public/roster.json')
  .find(({ key }) => key === 'luxrayM')
  .pool.map(({ name }) => name);
/** Those it strikes with from as far off as 175 px, and those with a shorter reach of their own. */
const SHOTS = ['Shock Wave', 'Thunderbolt', 'Thunder', 'Electro Ball', 'Electroweb', 'Rising Voltage'];
const STRIKES = [...SHOTS, 'Spark', 'Wild Charge', 'Discharge'];
const DRAWN = [...STRIKES, 'Thunder Wave'];
/** Those that stay as the engine has them: it does them asleep. */
const KEPT = ['Sleep Talk'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/109-luxray-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_LX_LOOKS', 'pbZrActing', 'pbTkAtBlow', `${source}; return PB_LX_ACTS;`)({}, ...Array(2).fill(() => {}));
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

test('the parts of poses that act out a move are there, and every move it has is drawn, acted out or kept', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of Object.values(moveActs).flat().filter(Boolean)) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act))
        assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual([...DRAWN, ...Object.keys(ACTS), ...KEPT].sort(), [...POOL].sort());
});

test("Luxray's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["luxrayM"], ["slowbro"])`);
    return page;
  };
  const playsThem = async (names) => {
    const page = await duels(),
      { missing, moves } = (await page.evaluate(`(${playAll})(["luxrayM"], ["luxrayM"], ${JSON.stringify(names)})`)).luxrayM;
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
      assert.ok(
        poses.some((pose) => pose in POSES),
        `${name}: ${poses}`,
      );
      if (STRIKES.includes(name)) assert.ok(damage > 0, `${name} strikes`);
      assert.equal(own, DRAWN.includes(name), `${name} is drawn anew`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  try {
    await t.test(
      'each is played to its end in its own poses, and leaves it as it was',
      () =>
      Promise.all(parts(POOL.filter((name) => !KEPT.includes(name)), 4).map(playsThem)), // prettier-ignore
    );

    await t.test("they hit as hard as the engine's own, and do the same; from 175 px too", async () => {
      const page = await duels(),
        compared = await page.evaluate(`(${compareLooks})("luxrayM", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      const far = await page.evaluate(`(${(names) => names.map((name) => { const set = window.duel('luxrayM', window.poolOf('luxrayM').find((move) => move.name === name).id); return [name, window.play(set, set.moves[0], { apart: 175 }).damage]; })})(${JSON.stringify(SHOTS)})`); // prettier-ignore
      for (const [name, damage] of far) assert.ok(damage > 0, `${name} at 175 px`);
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
