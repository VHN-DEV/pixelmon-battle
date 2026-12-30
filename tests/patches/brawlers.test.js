// Pokémon that fight with their bodies (engine patch 96-brawlers): their strikes fall on frames their sprites have; two of them that meet
// box, in headless Chrome: they block and strike by turns, one blow in all hurts, and one that can catches it and throws the other.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

const root = path.join(__dirname, '../..');
const BASIC = new Function(
  `const PB_BASIC_ATTACKS = {}; ${fs.readFileSync(path.join(root, 'engine/patches/96-brawlers/prelude.js'), 'utf8')}; return PB_BASIC_ATTACKS;`,
)();

test("the brawlers' hits fall on frames their poses have, and deal one blow in all", () => {
  const tables = Object.assign(
    {},
    ...['assets/sprites', 'adventure'].map((folder) =>
      JSON.parse(fs.readFileSync(path.join(root, 'public', folder, 'anims.json'), 'utf8')),
    ),
  );
  for (const [dex, { strikes, quick }] of Object.entries(BASIC)) {
    const anims = tables[dex]?.anims;
    assert.ok(anims, dex);
    for (const pose of ['Charge', ...Object.values(quick)]) assert.ok(anims[pose], `${dex} ${pose}`);
    for (const { anim, hits } of strikes.filter(({ anim }) => anims[anim])) {
      for (const [frame] of hits) assert.ok(frame < anims[anim].durations.length, `${dex} ${anim} frame ${frame}`);
      assert.ok(Math.abs(hits.reduce((all, [, part]) => all + part, 0) - 1) < 1e-9, `${dex} ${anim}`);
    }
    assert.ok(anims[strikes[0].anim], `${dex}: its first strike tells that its poses are there`);
  }
});

/** Two a few steps apart, one thinks; `says` answers the dice. What happens to them until both are done. Runs inside the page. */
function boxInPage([one, two], says) {
  const { b, user, foe } = window.duel(one, window.poolOf(one).slice(0, 4).map(({ id }) => id), { foes: [two] }); // prettier-ignore
  const [x, y] = [(b.bounds.minX + b.bounds.maxX) / 2, (b.bounds.minY + b.bounds.maxY) / 2];
  Object.assign(user, { x: x - 50, y });
  Object.assign(foe, { x: x + 50, y });
  const { chance } = b.rng,
    told = Object.entries(says);
  b.rng.chance = (p) => (told.find(([odds]) => +odds === p) || [0, chance.call(b.rng, p)])[1];
  for (const f of [user, foe]) f.ai.jabReady = f.ai.pbStrikeReady = 1e9; // (only a bout)
  const full = [user.hp, foe.hp],
    texts = [],
    { text } = b,
    poses = [new Set(), new Set()];
  b.text = (...at) => (texts.push(at[2]), text.apply(b, at));
  let begun = 0,
    far = 0;
  for (let n = 0; n < 400 && !(begun && !user.action && !foe.action && n > begun + 60); n++) {
    if (!begun) user.pbThink();
    b.step();
    if (!begun && user.action && foe.action) begun = n + 1;
    if (!begun) continue;
    [user, foe].forEach((f, i) => f.action && poses[i].add(f.anim));
    far = Math.max(far, Math.hypot(user.x - foe.x, user.y - foe.y));
  }
  return {
    begun,
    far,
    lost: [full[0] - user.hp, full[1] - foe.hp],
    texts,
    poses: poses.map((seen) => [...seen]),
    over: !user.action && !foe.action,
  };
}

test('two that fight with their bodies box when they meet', { timeout: 120000 }, async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["lucario"], ["primeape", "hitmonlee", "pidgeot"])`);
    const box = (pair, says) => page.evaluate(`(${boxInPage})(${JSON.stringify(pair)}, ${JSON.stringify(says)})`);
    // (0.6: whether it begins, and whether the last blow is caught; 0.35: whether two blows meet; 0.5: who strikes first)
    const thrown = await box(['lucario', 'primeape'], { 0.6: true, 0.35: false }),
      never = await box(['lucario', 'primeape'], { 0.6: false }),
      bird = await box(['lucario', 'pidgeot'], { 0.6: true }),
      kicker = await box(['lucario', 'hitmonlee'], { 0.6: true, 0.35: true, 0.5: true });
    assert.deepEqual(page.pageErrors, []);
    assert.ok(thrown.begun && thrown.over, JSON.stringify(thrown));
    assert.ok(thrown.texts.includes('CAUGHT!') && thrown.far > 60, JSON.stringify(thrown));
    assert.equal(thrown.lost.filter((hp) => hp > 0).length, 1, `one blow in all: ${thrown.lost}`);
    for (const poses of thrown.poses) assert.ok(poses.includes('Charge'), `each blocks: ${thrown.poses.join(' | ')}`);
    assert.equal(kicker.lost.filter((hp) => hp > 0).length, 1, JSON.stringify(kicker));
    assert.equal(never.begun, 0, 'now and then only');
    assert.equal(bird.begun, 0, 'one that has no such blows is left alone');
  } finally {
    server.stop();
    await chrome.close();
  }
});
