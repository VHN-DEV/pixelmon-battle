// Focus Blast struggles with a ball that comes at it (engine patches 10-orb-clash and 15-borrowed-aim), thrown by hand or fired from a
// mouth: played in the engine, in headless Chrome, against Lucario's Aura Sphere.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

const USERS = ['charizard', 'hydreigon']; // (by hand, from a mouth)

/** For how many ticks each one's Focus Blast struggles with an Aura Sphere fired in the same moment, and whether a beaten one flies on. Runs inside the page, as source text. */
function meetAuraSpheres(users) {
  const { engine, duel, poolOf, start } = window,
    idOf = (key, name) => poolOf(key).find((move) => move.name === name).id;
  return users.map((key) => {
    const { b, user, foe, moves } = duel(key, idOf(key, 'Focus Blast'), { foes: ['lucario'] });
    const [x, y] = [(b.bounds.minX + b.bounds.maxX) / 2, (b.bounds.minY + b.bounds.maxY) / 2];
    Object.assign(user, { x: x - 85, y });
    Object.assign(foe, { x: x + 85, y });
    user.face(0);
    foe.face(Math.PI);
    start(b, user, foe, moves[0]);
    start(b, foe, user, engine.moveObj(idOf('lucario', 'Aura Sphere')));
    let struggles = 0,
      fliesOn = false;
    for (let tick = 0; tick < 300; tick++) {
      b.step();
      if (user.pbStruggleAt === b.tick) struggles++;
      fliesOn ||= b.rkDetached?.length > 0;
    }
    return { key, struggles, fliesOn, ended: !user.action && !foe.action };
  });
}

test('Focus Blast struggles with a ball that comes at it', { timeout: 120000 }, async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(USERS)}, ["lucario"])`);
    const met = await page.evaluate(`(${meetAuraSpheres})(${JSON.stringify(USERS)})`);
    assert.deepEqual(page.pageErrors, []);
    for (const { key, struggles, fliesOn, ended } of met) {
      assert.ok(struggles > 60 && ended, `${key}: ${struggles} ticks, over: ${ended}`);
      assert.ok(!fliesOn, `${key}: the beaten ball is gone for good`);
    }
  } finally {
    server.stop();
    await chrome.close();
  }
});
