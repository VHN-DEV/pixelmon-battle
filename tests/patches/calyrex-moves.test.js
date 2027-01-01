// The signature moves of Calyrex's two riders, Glacial Lance and Astral Barrage (engine patch 07-legend-moves, calyrex-moves.js), in the
// engine, in headless Chrome: they end and leave nothing behind, also broken off; they reach the small and the giant with all their power,
// from near and from afar; who stands close to the target is hit too; a lance that is dodged hits no one.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, useOnce, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

/** By move: its owner; how many blows; a move of the same type and category whose damage goes with its power, and that power. */
const MOVES = {
  'Glacial Lance': { mon: 'calyrexicerider', blows: 1, like: 'sandslashA:Icicle Crash', power: 85 },
  'Astral Barrage': { mon: 'calyrexshadowrider', blows: 4, like: 'espeon:Shadow Ball', power: 80 },
};
const POWER = 120;

/** The move is used on a foe, another one standing `near` px beside that: what both have lost, and how much of it is left to draw. */
function withAnother({ mon, name, near, breakAt }) {
  const { b, user, foe, moves } = window.duel(mon, `pbLegendMoves:${name}`, { chance: false }),
    other = window.duel('calyrexicerider', [], {}).foe;
  Object.assign(other, { b, think() {}, x: foe.x, y: foe.y + near, side: foe.side });
  b.fighters.push(other);
  for (const f of [foe, other]) Object.assign(f, { maxHp: 1e5, hp: 1e5 });
  Object.assign(user, { x: foe.x - 140, y: foe.y });
  const before = b.visuals.length;
  window.start(b, user, foe, moves[0]);
  for (let tick = 0; user.action && tick < 300; tick++) {
    b.step();
    if (tick === breakAt) b.abort(user);
  }
  for (let i = 0; i < 3; i++) b.step();
  return { lost: [foe, other].map((f) => 1e5 - f.hp), left: b.visuals.filter((visual) => !visual.life).length - before };
}

test("Glacial Lance and Astral Barrage, the moves of Calyrex's riders", { timeout: 300000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const riders = Object.values(MOVES).map(({ mon }) => mon);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(riders)}, ["slowbro", "ribombee", "garchomp", "wailord"])`);
    const run = (fn, how) => page.evaluate(`(${fn})(${JSON.stringify(how)})`);

    for (const [name, { mon, blows, like, power }] of Object.entries(MOVES)) {
      await t.test(`${name} ends, leaves its user as it was, also broken off, and is what the card says`, async () => {
        const results = await page.evaluate(`(${playAll})(["${mon}"], ["${mon}"], ${JSON.stringify([name])})`);
        assert.deepEqual(results[mon].missing, []);
        const { ended, state, left, damage, now, told } = results[mon].moves[name];
        assert.ok(ended && damage > 0);
        for (const after of [state, ...left]) assert.deepEqual(after, CLEAN);
        assert.deepEqual(told, now);
        for (const breakAt of [20, 62, 75])
          assert.equal((await run(withAnother, { mon, name, near: 20, breakAt })).left, 0, `broken off at ${breakAt}`);
      });

      await t.test(`${name} strikes the small and the giant, near and far, with all of its power`, async () => {
        for (const foe of ['ribombee', 'garchomp', 'wailord']) {
          const use = (id, apart) => run(useOnce, { mon, id, foe, apart, chance: false }),
            [close, far] = [await use(`pbLegendMoves:${name}`, 60), await use(`pbLegendMoves:${name}`, 180)];
          assert.deepEqual([close.blows, far.blows, far.damage], [blows, blows, close.damage], foe);
          if (foe === 'ribombee') continue; // (too small for every part of a Shadow Ball)
          const usual = (await use(like, 120)).damage * (POWER / power);
          assert.ok(Math.abs(far.damage / usual - 1) < 0.06, `${foe}: ${far.damage}, by its power ${usual}`);
        }
      });
    }

    await t.test('who stands close to the target is hit as hard, and who stands further off is not', async () => {
      for (const [name, { mon }] of Object.entries(MOVES)) {
        const [foe, other] = (await run(withAnother, { mon, name, near: 24 })).lost;
        assert.ok(foe > 0 && other === foe, `${name}: ${foe} and ${other}`);
        assert.equal((await run(withAnother, { mon, name, near: 110 })).lost[1], 0, name);
      }
    });

    await t.test('a lance leapt aside from at the last moment flies on and hits no one', async () => {
      const { blows } = await run(useOnce, {
        mon: 'calyrexicerider',
        id: 'pbLegendMoves:Glacial Lance',
        apart: 180,
        leaps: 90,
        leapsAt: 66,
      });
      assert.equal(blows, 0);
    });
    assert.deepEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
