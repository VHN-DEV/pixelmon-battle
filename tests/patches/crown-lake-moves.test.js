// The signature moves of Uxie, Mesprit and Azelf (Mystical Power), Zarude (Jungle Healing), Regidrago (Dragon Energy) and Urshifu (Wicked Blow,
// Surging Strikes): the first two from engine patch 07-legend-moves (mystical-power.js, jungle-healing.js), the others the engine's own. In the
// engine, in headless Chrome: they end and leave nothing behind, also broken off; they reach the small and the giant; what each does besides.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, useOnce, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const OWNERS = {
  'Mystical Power': ['uxie', 'mesprit', 'azelf'],
  'Dragon Energy': ['regidrago'],
  'Wicked Blow': ['urshifu'],
  'Surging Strikes': ['urshifurapidstrike'],
};
const IDS = { 'Dragon Energy': 'regidragoRG:Dragon Energy', 'Wicked Blow': 'urshifuM:Wicked Blow' };

/** Zarude heals itself and who fights beside it, and breaks off halfway: what both have before and after, and what is left to draw. */
function healAll({ breakAt }) {
  const { b, user, moves } = window.duel('zarude', 'pbLegendMoves:Jungle Healing', { foes: ['slowbro', 'slowbro'] });
  const mate = b.fighters[1];
  mate.side = user.side; // (as in a Double battle)
  for (const f of [user, mate]) Object.assign(f, { maxHp: 1000, hp: 300 });
  b.applyStatus(b, user, 'brn');
  const before = b.visuals.length;
  window.start(b, user, mate, moves[0]);
  let most = 0;
  for (let tick = 0; user.action && tick < 300; tick++) {
    b.step();
    most = Math.max(most, b.visuals.length - before);
    if (tick === breakAt) b.abort(user);
  }
  for (let i = 0; i < 3; i++) b.step();
  const left = b.visuals.filter((visual) => !visual.life).length - before;
  return { user: user.hp, mate: mate.hp, status: user.status || null, most, left, worth: moves[0].utility(user, mate, 100) };
}

test('Mystical Power, Jungle Healing, Dragon Energy, Wicked Blow, Surging Strikes', { timeout: 300000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(
      `(${setUpDuels})(${JSON.stringify([...Object.values(OWNERS).flat(), 'zarude'])}, ["slowbro", "ribombee", "wailord"])`,
    );
    const use = (name, how = {}) =>
      page.evaluate(`(${useOnce})(${JSON.stringify({ mon: OWNERS[name][0], id: IDS[name] || `pbLegendMoves:${name}`, ...how })})`);

    for (const [name, forms] of Object.entries(OWNERS))
      await t.test(`${name} ends, leaves its user as it was, also broken off, and is what the card says`, async () => {
        const results = await page.evaluate(`(${playAll})(${JSON.stringify(forms)}, ${JSON.stringify(forms)}, ${JSON.stringify([name])})`);
        for (const form of forms) {
          assert.deepEqual(results[form].missing, []);
          const { ended, state, left, damage, now, told } = results[form].moves[name];
          assert.ok(ended && damage > 0, `${form}: ${name}`);
          for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${form}: ${name}`);
          assert.deepEqual(told, now);
        }
      });

    await t.test('they reach the small and the giant, from near and from as far as they go', async () => {
      for (const [name, blows, far] of [
        ['Mystical Power', 1, 175],
        ['Dragon Energy', 5, 175],
        ['Wicked Blow', 1, 100],
        ['Surging Strikes', 3, 100],
      ])
        // prettier-ignore
        for (const foe of [name === 'Dragon Energy' ? 'slowbro' : 'ribombee', 'wailord']) // (Ribombee, a Fairy type, feels no dragon)
          for (const apart of [60, far]) assert.equal((await use(name, { foe, apart })).blows, blows, `${name}: ${foe} at ${apart} px`);
    });

    await t.test('Mystical Power raises its user’s Sp. Atk once it strikes, not when it misses', async () => {
      const stageAfter = (hides) =>
        page.evaluate(`(() => {
          const { b, user, foe, moves } = window.duel('uxie', 'pbLegendMoves:Mystical Power', { chance: true });
          Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
          Object.assign(user, { x: foe.x - 120, y: foe.y });
          window.start(b, user, foe, moves[0]);
          for (let tick = 0; user.action && tick < 300; tick++) {
            if (tick === 42) foe.hidden = ${hides};
            b.step();
          }
          return user.stages?.spa || 0;
        })()`);
      assert.deepEqual([await stageAfter(false), await stageAfter(true)], [1, 0]);
    });

    await t.test('Jungle Healing gives back a quarter of their HP to it and to who fights beside it, and cures it', async () => {
      const { user, mate, status, most, left, worth } = await page.evaluate(`(${healAll})({})`);
      assert.deepEqual([user, mate, status, left], [550, 550, null, 0]);
      assert.ok(most >= 5 && worth > 0, `${most} pictures, worth ${worth}`);
      const broken = await page.evaluate(`(${healAll})({ breakAt: 20 })`);
      assert.deepEqual([broken.mate, broken.left], [300, 0]);
    });

    await t.test('Dragon Energy is weaker the less HP is left', async () => {
      const damageAt = (share) =>
        page.evaluate(`(() => {
          const set = window.duel('regidrago', 'regidragoRG:Dragon Energy', { chance: false });
          set.user.hp = Math.round(set.user.maxHp * ${share});
          return window.play(set, set.moves[0]).damage;
        })()`);
      const [whole, half] = [await damageAt(1), await damageAt(0.5)];
      assert.ok(Math.abs(half / whole - 0.5) < 0.06, `${half} against ${whole}`);
    });
    assert.deepEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
