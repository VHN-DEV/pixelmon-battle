// Pheromosa's Ice Beam is one beam from one foot (engine/patches/19-orb-at-mouth): played in the engine, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

// Runs inside the page (sent as source text)
/** The move at a foe `apart` px away, `slope` degrees below its user, that walks round it by `walks` radians a tick. */
function fireInPage(slope, apart, walks) {
  const { b, user, foe, moves } = window.duel('pheromosaJJ', 'pheromosaJJ:Ice Beam', { foes: ['espeon'], chance: false }),
    before = new Set(b.visuals),
    dirs = [];
  let angle = (slope * Math.PI) / 180,
    strips = 0;
  const place = () => Object.assign(foe, { x: user.x + Math.cos(angle) * apart, y: user.y + Math.sin(angle) * apart });
  Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
  Object.assign(user, { x: (b.bounds.minX + b.bounds.maxX) / 2, y: (b.bounds.minY + b.bounds.maxY) / 2 });
  place();
  window.start(b, user, foe, moves[0]);
  while (user.action) {
    b.step();
    if (user.anim !== 'Kick') continue;
    dirs.push(user.dir);
    strips += b.visuals.filter((visual) => !before.has(visual) && visual.layer === 'ground' && visual.life === 400).length;
    if (walks) ((angle += walks), place());
  }
  return {
    ticks: dirs.length,
    turns: dirs.filter((dir, i) => i && dir !== dirs[i - 1]).length,
    from: dirs[0],
    to: dirs.at(-1),
    strips,
    damage: 1e5 - foe.hp,
  };
}

test("Pheromosa's Ice Beam is one beam and leaves from one foot", async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/manifest.json');
    await page.evaluate(`(${setUpDuels})(['pheromosaJJ'], ['espeon'])`);
    const fire = (...how) => page.evaluate(`(${fireInPage})(${how.map((x) => x ?? 0)})`);

    await t.test('it does not turn to and fro at a foe that stands still, whatever the slope', async () => {
      for (const apart of [60, 150])
        for (const slope of [0, 15, 20, 25, 65, 110, 160, 200, 250, 340]) {
          const shot = await fire(slope, apart);
          assert.ok(shot.ticks > 30 && shot.damage > 0, `${slope}° at ${apart} px: fires and strikes`);
          assert.ok(shot.turns <= 1, `${slope}° at ${apart} px: turned ${shot.turns} times`);
        }
    });
    await t.test('no strip of ice lies under it like a second beam', async () => assert.equal((await fire(20, 150)).strips, 0));
    await t.test('it still turns after a foe that walks round it', async () => {
      const shot = await fire(0, 100, 0.03);
      assert.ok(shot.to !== shot.from && shot.turns <= 3, JSON.stringify(shot));
    });
  } finally {
    await chrome.close();
    server.stop();
  }
});
