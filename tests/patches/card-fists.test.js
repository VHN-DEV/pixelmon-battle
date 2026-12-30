// In 2.5D a blow glows at the fist in the fighter's picture, and no solid ball hides it (src/view3d/moves/kit.js, fist; custom/famA.js,
// drawElementOrb; custom/v2.js, Thunder Punch): the moves' drawing run beside the engine, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

// Runs inside the page (sent as source text)
/** A move of Lucario drawn on a flat card or a model without hands: how many balls, lights and how far the lights are from the nearer hand at most, px. */
async function blowInPage(id, view) {
  const { Kit } = await import('/view3d/moves/kit.js'),
    { MOVES3D_V2 } = await import('/view3d/moves/table.js'),
    { b, user, foe, moves } = window.duel('lucario', id, { foes: ['espeon'], chance: false }),
    camera = { position: { x: 0, y: 300, z: 0 } },
    draws = (own) => new Proxy(own, { get: (it, key) => it[key] ?? (() => {}) }),
    seen = { balls: 0, lights: 0, off: 0 },
    vfx = {
      env: { camera },
      mesh: (shape) => void (seen.balls += shape === 'ball'),
      light(at) {
        const hands = ['rh', 'lh'].map((hand) => user.pt(hand)),
          far = hands.map((hand) => Math.hypot(at.x - hand.x, at.y - (user.y - hand.y)));
        seen.lights++;
        seen.off = Math.max(seen.off, Math.min(...far));
      },
    },
    kit = new Kit({
      b,
      fx: draws({}),
      vfx: draws(vfx),
      frame: () => b.frame,
      lift3: (x, y, out) => out.set(x, 0, y),
      anchor: () => null,
      space: { k: 1, run: (k, code) => code() },
    }),
    use = { f: user, t: foe, data: {}, seed: 1, blobs: [], parts: [], hits: [], live: true, age: 0 };
  b.pbIs3DView = view;
  Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
  Object.assign(user, { x: foe.x - 80, y: foe.y });
  window.start(b, user, foe, moves[0]);
  while (user.action && foe.hp === 1e5) {
    b.step();
    use.age++;
    Object.assign(camera.position, { x: user.x, z: user.y + 1000 });
    MOVES3D_V2[moves[0].name].frame(use, kit);
  }
  return seen;
}

let chrome, page, server;
test.before(async () => {
  [server, chrome] = await Promise.all([startTestServer(), launchChrome()]);
  page = await chrome.newPage();
  await page.goto(server.url + '/manifest.json');
  await page.evaluate(`(${setUpDuels})(['lucario'], ['espeon'])`);
});
test.after(async () => {
  await chrome?.close();
  server?.stop();
});

test('on a flat card the punch glows at the fist of the picture, with no ball over it', async () => {
  for (const id of ['typhlosion:Thunder Punch', 'swampertNM:Ice Punch', 'toxicroak:Drain Punch']) {
    const card = await page.evaluate(`(${blowInPage})(${JSON.stringify(id)}, 'cards')`),
      model = await page.evaluate(`(${blowInPage})(${JSON.stringify(id)}, true)`);
    assert.ok(card.lights > 5, `${id}: ${card.lights} lights`);
    assert.ok(card.off < 1, `${id}: the light is ${card.off} px from the hand`);
    assert.equal(card.balls, 0, `${id}: ${card.balls} balls on the card`);
    assert.ok(model.balls > 0, `${id}: a model keeps its ball`);
  }
});
