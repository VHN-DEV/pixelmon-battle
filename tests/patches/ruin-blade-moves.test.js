// Ruination of the four Treasures of Ruin, Pecharunt's Malignant Chain, and the blades of Iron Leaves, Iron Boulder and Iron Crown (engine patch
// 07-legend-moves: ruin-moves.js, malignant-chain.js, neon-blades.js), in the engine, in headless Chrome: they end and leave nothing behind,
// also broken off; they reach the small and the giant, from near and far; Ruination takes half of the HP left; what each does besides.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, useOnce, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const OWNERS = {
  Ruination: ['wochien', 'chienpao', 'tinglu', 'chiyu'],
  'Malignant Chain': ['pecharunt'],
  Psyblade: ['ironleaves'],
  'Mighty Cleave': ['ironboulder'],
  'Tachyon Cutter': ['ironcrown'],
};
const everyone = Object.values(OWNERS).flat();

test('Ruination, Malignant Chain and the neon blades', { timeout: 300000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  const duels = async (mons, foes) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(mons)}, ${JSON.stringify(foes)})`);
    return page;
  };
  try {
    const page = await duels(everyone, ['slowbro', 'ribombee', 'wailord']);
    const use = (name, how = {}) =>
      page.evaluate(`(${useOnce})(${JSON.stringify({ mon: OWNERS[name][0], id: `pbLegendMoves:${name}`, ...how })})`);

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

    await t.test('they reach the small and the giant, from near and far, as many times as they strike', async () => {
      for (const name of Object.keys(OWNERS))
        for (const foe of ['ribombee', 'wailord'])
          for (const apart of [70, 175])
            assert.equal((await use(name, { foe, apart })).blows, name === 'Tachyon Cutter' ? 2 : 1, `${name}: ${foe} at ${apart} px`);
    });

    await t.test('Ruination takes half of the HP left, a good third of that through a Guard, and misses one that leaps away', async () => {
      for (const mon of OWNERS.Ruination) assert.equal((await use('Ruination', { mon })).damage, 50000, mon);
      assert.equal((await use('Ruination', { hp: 3001 })).damage, 1500);
      assert.equal((await use('Ruination', { guards: true })).damage, 17500);
      assert.equal((await use('Ruination', { leaps: 130 })).damage, 0);
    });

    await t.test('Malignant Chain may badly poison; one that leaps aside is not caught', async () => {
      const { status, isToxic } = await use('Malignant Chain');
      assert.deepEqual([status, isToxic], ['psn', true]);
      assert.equal((await use('Malignant Chain', { chance: false })).status, null);
      assert.equal((await use('Malignant Chain', { leaps: 110, leapsAt: 30 })).damage, 0);
    });

    await t.test('Psyblade is half as strong again on Electric Terrain', async () => {
      const [plain, charged] = [await use('Psyblade'), await use('Psyblade', { terrain: 'electric' })];
      assert.ok(Math.abs(charged.damage / plain.damage - 1.5) < 0.03, `${charged.damage} against ${plain.damage}`);
    });

    await t.test('a Protect holds Psyblade, not Mighty Cleave', async () => {
      assert.equal((await use('Psyblade', { shielded: true })).damage, 0);
      assert.ok((await use('Mighty Cleave', { shielded: true })).damage > 0);
    });

    await t.test('Tachyon Cutter flies after one that leaps away', async () => {
      assert.equal((await use('Tachyon Cutter', { leaps: 110, leapsAt: 27 })).blows, 2);
    });
    assert.deepEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
