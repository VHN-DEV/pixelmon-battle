// Ivy Cudgel in the colours of Ogerpon's mask (engine patch 128-ivy-cudgel) in the engine, in headless Chrome: green with the Teal Mask
// alone, with the others nothing it shows is; it strikes, is played to its end and leaves Ogerpon as it was, also when it is broken off.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

/** The type each mask gives the move, before Ogerpon Terastallizes and after. */
const MASKS = {
  ...{ ogerpontealmask: 'grass', ogerponwellspring: 'water', ogerponhearthflame: 'fire', ogerponcornerstone: 'rock' },
  ...{ ogerpontealtera: 'grass', ogerponwellspringtera: 'water', ogerponhearthflametera: 'fire', ogerponcornerstonetera: 'rock' },
};

// Runs inside the page (sent as source text): `form` plays the move as a battle gives it to it; how much green it shows: pixels of what is
// drawn, and particles.
async function swingInPage(form) {
  const { withFormTypedMoves } = await import('/offline/js/form-moves.js');
  const { id } = window.poolOf(form).find(({ name }) => name === 'Ivy Cudgel');
  const set = window.duel(form, id, { chance: false }), { b, user, foe } = set, [move] = withFormTypedMoves(user.spec).moves; // prettier-ignore
  const { ended, state, damage } = window.play(set, move), left = [8, 30, 44, 60].map((breakAt) => window.play(set, move, { breakAt }).state); // prettier-ignore
  for (let i = 0; i < 400; i++) b.step(); // (what those left on the ground is gone)
  Object.assign(user, { x: foe.x - 90, y: foe.y });
  const isGreen = ([r, g, blue]) => g > r + 40 && g > blue + 15, green = { drawn: 0, shed: 0 }; // prettier-ignore
  const canvas = Object.assign(document.createElement('canvas'), { width: 260, height: 200 }), ctx = canvas.getContext('2d', { willReadFrequently: true }); // prettier-ignore
  window.start(b, user, foe, move);
  for (let i = 1; i < 130; i++) {
    b.step();
    green.shed += b.fx.list.filter(({ mv, stops }) => mv === move.name && stops.some(([, rgb]) => isGreen(rgb))).length;
    if (i % 6) continue;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 260, 200);
    ctx.translate(130 - (user.x + foe.x) / 2, 140 - foe.y);
    for (const visual of b.visuals) if (!visual.dead && visual.mv === move.name) visual.draw?.(ctx, b.frame, visual.age);
    const { data } = ctx.getImageData(0, 0, 260, 200);
    for (let at = 0; at < data.length; at += 4) if (data[at + 3] > 200 && isGreen(data.subarray(at, at + 3))) green.drawn++;
  }
  return { type: move.type, ended, state, left, damage, green };
}

test("Ivy Cudgel has the colours of Ogerpon's mask", { timeout: 300000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome(); // prettier-ignore
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(Object.keys(MASKS))}, ["slowbro"])`);
    for (const [form, type] of Object.entries(MASKS))
      await t.test(form, async () => {
        const swing = await page.evaluate(`(${swingInPage})("${form}")`);
        assert.equal(swing.type, type);
        assert.ok(swing.ended && swing.damage > 0, 'it ends, and hurts');
        for (const after of [swing.state, ...swing.left]) assert.deepEqual(after, CLEAN, 'it leaves it as it was');
        if (type === 'grass') assert.ok(swing.green.drawn > 0 && swing.green.shed > 0, JSON.stringify(swing.green));
        else assert.deepEqual(swing.green, { drawn: 0, shed: 0 });
      });
    assert.deepEqual(page.pageErrors, []);
  } finally {
    server.stop();
    await chrome.close();
  }
});
