// Rayquaza's Twister (engine/patches/84-rayquaza-flight, storm.js and twister.js) in the engine, in headless Chrome: in every form it hits
// as hard as the engine's own, whatever the dice; it ends where it began, in the air; and one that is broken off, high up in its clouds,
// or whose foe gets away, leaves nothing of itself behind.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, compareLooks } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const FORMS = ['rayquaza', 'rayquazamega', 'rayquazaaltcolor'];

// Runs inside the page (sent as source text): one Twister, broken off after `breakAt` ticks, or whose foe goes where the whirlwind is not.
function twisterInPage(form, { breakAt, runs, view = false } = {}) {
  const set = window.duel(form, window.poolOf(form).find(({ name }) => name === 'Twister').id, { chance: false }), { b, user, foe, moves } = set, { minX, maxX, minY, maxY } = b.bounds;
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: (minX + maxX) / 2 + 80, y: (minY + maxY) / 2 });
  Object.assign(user, { x: foe.x - 150, y: foe.y });
  for (let i = 0; i < 20; i++) b.step();
  const home = [user.x, user.y], before = b.visuals.length;
  let highest = 0, ticks = 0, on = 0;
  b.pbIs3DView = view;
  window.start(b, user, foe, moves[0]);
  while (user.action && ticks < 500) {
    b.step();
    if (++ticks === breakAt) b.abort(user);
    if (runs && ticks > 40) foe.x = ticks % 80 < 40 ? minX + 40 : maxX - 40;
    highest = Math.max(highest, user.z);
    on = Math.max(on, b.visuals.length - before);
  }
  const moved = Math.hypot(user.x - home[0], user.y - home[1]);
  for (let i = 0; i < 200; i++) window.engine.stepRanked(b, []); // (a whirlwind that is down goes on by itself, which b.step alone does not see to)
  const isIn = user.x >= minX && user.x <= maxX && user.y >= minY && user.y <= maxY;
  return { ticks, highest, on, moved, isIn, left: b.visuals.length - before, camWide: !!b.camWide, scripted: !!user.scripted, z: user.z, track: user.pbRqTrack ?? null, damage: 1e5 - foe.hp };
}

test("Rayquaza's Twister", { timeout: 240000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(FORMS)}, ["slowbro"])`);
    const twister = (form, how) => page.evaluate(`(${twisterInPage})(${JSON.stringify(form)}, ${JSON.stringify(how)})`);
    const checkClean = ({ left, camWide, scripted, track, isIn, z }, what) => {
      assert.deepEqual({ left, camWide, scripted, track, isIn }, { left: 0, camWide: false, scripted: false, track: null, isIn: true }, what);
      assert.ok(z > 5 && z < 120, `${what}: it flies as high as it does, ${z}`);
    };

    await t.test("it hits as hard as the engine's own, with bad dice and good ones", async () => {
      for (const form of FORMS) {
        const { Twister } = await page.evaluate(`(${compareLooks})(${JSON.stringify(form)}, ["Twister"])`);
        for (const [engines, own] of Twister) assert.ok(Math.abs(own.damage / engines.damage - 1) < 0.06, `${form}: ${own.damage} beside ${engines.damage}`);
      }
    });

    await t.test('it flies up into the clouds and comes back to where it was', async () => {
      for (const form of FORMS) {
        const done = await twister(form);
        assert.ok(done.highest > 200 && done.on >= 6, `${form}: ${done.highest} px up, ${done.on} visuals`);
        assert.ok(done.moved < 3, `${form}: back ${done.moved} px off`);
        assert.ok(done.ticks < 200, `${form}: ${done.ticks} ticks`);
        checkClean(done, form);
      }
    });

    await t.test('broken off anywhere, or with nobody in it, it leaves nothing behind', async () => {
      for (const breakAt of [10, 40, 60, 100, 140]) checkClean(await twister('rayquazamega', { breakAt }), `broken off at ${breakAt}`);
      const missed = await twister('rayquaza', { runs: true });
      assert.equal(missed.damage, 0, 'the foe was never in it');
      checkClean(missed, 'missed');
    });
    await t.test("in the 2.5D view, which has no such storm, it is the engine's own", async () => {
      const done = await twister('rayquazamega', { view: 'cards' });
      assert.ok(done.highest < 200 && done.damage > 0, `${done.highest} px up, ${done.damage} damage`);
    });
    assert.deepEqual(page.pageErrors, []);
  } finally {
    chrome.close();
    server.stop();
  }
});
