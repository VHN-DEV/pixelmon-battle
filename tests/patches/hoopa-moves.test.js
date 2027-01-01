// Hyperspace Fury and Hyperspace Hole (engine patch 07-legend-moves: hoopa-rings.js, hoopa-moves.js), in the engine, in headless Chrome: both
// forms of Hoopa send arms through rings, Unbound its own and Confined large ones that take shape first; they reach the small and the giant,
// go through a Protect, and leave nothing behind, also broken off.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, useOnce, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const FORMS = ['hoopa', 'hoopaunbound'];
const MOVES = ['Hyperspace Fury', 'Hyperspace Hole'];

/** `mon` uses move `id`, broken off at tick `breakAt`: whether its arms were off its body, and what is left 60 ticks after. */
function breakOff({ mon, id, breakAt }) {
  const { b, user, foe, moves } = window.duel(mon, id, { chance: true });
  const before = b.visuals.length;
  foe.maxHp = foe.hp = 1e5;
  window.start(b, user, foe, moves[0]);
  for (let tick = 0; tick < breakAt; tick++) b.step();
  const during = { pose: user.anim, hoopsAway: !!user.pbHoopsAway, visuals: b.visuals.length - before };
  b.abort(user);
  for (let tick = 0; tick < 20; tick++) b.step(); // (a blow stops the time for a moment)
  const after = { pose: user.anim, hoopsAway: !!user.pbHoopsAway };
  for (let tick = 0; tick < 60; tick++) b.step();
  return { during, after: { ...after, visuals: b.visuals.length - before } };
}

/** The ring as the page draws it (battle.pbDrawRing), things going through it along `facing`: how wide and high it is, px, and its middle. */
function drawnRing(facing) {
  const { b } = window.duel('hoopa', 'pbLegendMoves:Hyperspace Hole');
  const ctx = Object.assign(document.createElement('canvas'), { width: 200, height: 200 }).getContext('2d', { willReadFrequently: true });
  b.pbDrawRing(ctx, { x: 100, y: 100, r: 50, facing, open: 1 }, 0);
  const { data } = ctx.getImageData(0, 0, 200, 200);
  const shown = Array.from({ length: 200 * 200 }, (_, i) => i).filter((i) => data[i * 4 + 3] > 200);
  const sizeOf = (places) => Math.max(...places) - Math.min(...places) + 1;
  const middle = (100 * 200 + 100) * 4;
  return {
    wide: sizeOf(shown.map((i) => i % 200)),
    high: sizeOf(shown.map((i) => Math.floor(i / 200))),
    middle: [...data.slice(middle, middle + 3)],
  };
}

test('Hyperspace Fury and Hyperspace Hole', { timeout: 300000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(FORMS)}, ["slowbro", "ribombee", "wailord"])`);
    const run = (what, how) => page.evaluate(`(${what})(${JSON.stringify(how)})`);
    const use = (mon, name, how = {}) => run(useOnce, { mon, id: `pbLegendMoves:${name}`, ...how });

    await t.test('they end, leave their user as it was, also broken off, and are what the card says', async () => {
      const results = await page.evaluate(`(${playAll})(${JSON.stringify(FORMS)}, ${JSON.stringify(FORMS)}, ${JSON.stringify(MOVES)})`);
      for (const form of FORMS) {
        assert.deepEqual(results[form].missing, []);
        for (const name of MOVES) {
          const { ended, state, left, damage, now, told, poses } = results[form].moves[name];
          assert.ok(ended && damage > 0, `${form}: ${name}`);
          for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${form}: ${name}`);
          assert.deepEqual(told, now);
          assert.equal(poses.includes('Armless'), form === 'hoopaunbound', `${form}: ${name} in ${poses}`);
        }
      }
    });

    await t.test('broken off at any moment, the rings and arms go, and Hoopa Unbound has its own back', async () => {
      for (const mon of FORMS)
        for (const [name, moments] of [
          ['Hyperspace Fury', [10, 34, 60, 104]],
          ['Hyperspace Hole', [10, 30, 44]],
        ])
          // prettier-ignore
          for (const breakAt of moments) {
            const { during, after } = await run(breakOff, { mon, id: `pbLegendMoves:${name}`, breakAt });
            assert.ok(during.hoopsAway && during.visuals > 0, `${mon}: ${name} at ${breakAt}`);
            assert.equal(during.pose === 'Armless', mon === 'hoopaunbound', `${mon}: ${name} at ${breakAt}`);
            assert.ok(after.pose !== 'Armless' && !after.hoopsAway && after.visuals <= 0, `${mon}: ${name} at ${breakAt}: ${JSON.stringify(after)}`); // prettier-ignore
          }
    });

    await t.test('four blows and a last one, or a single one, on the small and the giant, from near and far', async () => {
      for (const mon of FORMS)
        for (const foe of ['ribombee', 'wailord'])
          for (const apart of [70, 220]) {
            assert.equal((await use(mon, 'Hyperspace Fury', { foe, apart })).blows, 5, `${mon}: ${foe} at ${apart} px`);
            assert.equal((await use(mon, 'Hyperspace Hole', { foe, apart })).blows, 1, `${mon}: ${foe} at ${apart} px`);
          }
    });

    await t.test('they go through a Protect, and find one that leaps away', async () => {
      for (const name of MOVES) {
        assert.ok((await use('hoopaunbound', name, { shielded: true })).damage > 0, name);
        assert.ok((await use('hoopaunbound', name, { leaps: 110, leapsAt: 20 })).damage > 0, name);
      }
    });

    await t.test("the page's rings are drawn by the same hand: round seen from the front, narrow from the side", async () => {
      const [front, side] = [await run(drawnRing, Math.PI / 2), await run(drawnRing, 0)];
      assert.ok(Math.abs(front.wide - front.high) < 12, JSON.stringify(front));
      assert.ok(side.wide < front.wide * 0.7 && side.high > 90, JSON.stringify(side));
      const [red, green, blue] = front.middle;
      assert.ok(red > 190 && blue > green, `its middle is ${front.middle}`); // (magenta to white pink)
    });
    assert.deepEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
