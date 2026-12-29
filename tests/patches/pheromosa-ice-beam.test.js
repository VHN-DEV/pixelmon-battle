// Pheromosa's Ice Beam is one beam from one foot (engine/patches/19-orb-at-mouth), and in 2.5D what is fired from the mouth leaves
// its user where it does in 2D (src/view3d/moves/kit.js, mouth): played in the engine, in headless Chrome.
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

/** How far the 2.5D beam of a flat card starts from where the 2D one does, at most over the move, px; the view looks straight at the card. */
async function rootInPage(key, id) {
  const { Kit } = await import('/view3d/moves/kit.js'),
    { MOVES3D_V2 } = await import('/view3d/moves/table.js'),
    { b, user, foe, moves } = window.duel(key, id, { foes: ['espeon'], chance: false }),
    camera = { position: { x: 0, y: 300, z: 0 } },
    draws = (own) => new Proxy(own, { get: (it, name) => it[name] ?? (() => {}) }),
    lift3 = (x, y, out) => out.set(x, 0, y),
    kit = new Kit({
      b,
      fx: draws({}),
      vfx: draws({ env: { camera } }),
      frame: () => b.frame,
      lift3,
      anchor: () => null,
      space: { k: 1, run: (k, code) => code() },
    }),
    use = { f: user, t: foe, data: {}, seed: 1, blobs: [], parts: [], hits: [], live: true };
  Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
  Object.assign(user, { x: foe.x - 140, y: foe.y - 20 });
  window.start(b, user, foe, moves[0]);
  let off = 0,
    fired = 0;
  while (user.action) {
    b.step();
    if (!user.action) break;
    Object.assign(camera.position, { x: user.x, z: user.y + 1000 });
    use.beam = b.beams.find((beam) => beam.owner === user && beam.alive) || null;
    MOVES3D_V2[moves[0].name].frame(use, kit);
    const { beam } = use,
      drawn = beam ? { x: beam.x0, y: beam.y0 } : key === 'pheromosaJJ' ? moves[0].pbShotFrom(user) : user.pt('head');
    if (beam) fired++;
    off = Math.max(off, Math.hypot(use.data.src.x - drawn.x, user.y - use.data.src.y - Math.min(drawn.y, user.y)));
  }
  return { off, fired };
}

test("Pheromosa's Ice Beam is one beam and leaves from one foot", async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/manifest.json');
    await page.evaluate(`(${setUpDuels})(['pheromosaJJ', 'lapras', 'inteleonM8'], ['espeon'])`);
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
    // From its foot, its head (twice), and its finger, where the 2D beam starts.
    for (const [key, id, hasBeam] of [
      ['pheromosaJJ', 'pheromosaJJ:Ice Beam', false],
      ['lapras', 'lapras:Ice Beam', false],
      ['lapras', 'altariaLC45:Dragon Pulse', true],
      ['inteleonM8', 'inteleonM8:Ice Beam', true],
    ])
      await t.test(`in 2.5D ${id} leaves ${key} where the 2D one does`, async () => {
        const { off, fired } = await page.evaluate(`(${rootInPage})('${key}', '${id}')`);
        assert.ok(off <= 4, `${off} px away`);
        assert.equal(fired > 0, hasBeam);
      });
  } finally {
    await chrome.close();
    server.stop();
  }
});
