// Lugia's looks of moves it has from others (engine patch 70-lugia-looks) in the engine, in headless Chrome: they hit as hard and do the
// same as the engine's, on it and on nobody else; they are played in the sheet's poses; and all of them end and leave Lugia as it was,
// also when they are broken off midway. So does Shadow Lugia.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

/** The moves, and the sheet's poses each is played in. */
const DRAWN = {
  'Dragon Rush': ['Howl', 'RiseSpin', 'Roll'],
  'Brave Bird': ['Flap', 'RiseSpin', 'Roll'],
  'Thunder Wave': ['AirBlow'],
  'Water Pulse': ['Blow'],
  Hurricane: ['Flap'],
  Reflect: ['Guard'],
};
const HARMLESS = ['Thunder Wave', 'Reflect'], names = Object.keys(DRAWN);

test("Lugia's looks of moves it shares", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["lugia", "lugiashadow", "crobat"], ["slowbro"])`);
    return page;
  };
  try {
    await t.test('each is played to its end in the poses of the sheet, and leaves it as it was', async () => {
      await Promise.all(['lugia', 'lugiashadow'].map(async (form) => {
        const page = await duels();
        const { missing, moves } = (await page.evaluate(`(${playAll})(["${form}"], ["${form}"], ${JSON.stringify(names)})`))[form];
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(missing, [], 'it can learn them all');
        for (const [name, { ended, state, left, poses, damage, own, now, then, told }] of Object.entries(moves)) {
          assert.ok(own && ended, `${name} is its own and ends`);
          assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
          for (const broken of left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
          for (const pose of DRAWN[name]) assert.ok(poses.includes(pose), `${name}: ${pose} in ${poses}`);
          assert.equal(damage > 0, !HARMLESS.includes(name), `${name}: ${damage} damage`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
        }
      }));
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("lugia", ${JSON.stringify(names)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([engine, own], isLucky) => {
          // (unlucky, the engine's own flies over its target, as Lugia is high up in the air already: see the lucky one)
          if (name === 'Brave Bird' && !isLucky) return assert.ok(!engine.damage && own.damage > 0 && own.gained < 0);
          const { damage, gained, ...effects } = engine, { damage: ownDamage, gained: ownGained, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.02), `${what}: ${ownDamage} of ${damage}`);
          assert.ok(Math.abs(gained - ownGained) <= 4, `${what}: its own HP ${ownGained}, not ${gained}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.equal(compared['Thunder Wave'][1][1].status, 'par');
      assert.deepEqual(compared.Reflect[1][1].screens, ['reflect']);
      assert.equal(await page.evaluate(`!!window.duel('crobat', 'crobat:Brave Bird').moves[0].pbOwnSize`), false, 'others keep the look they had');
    });

    await t.test('those that fly at a target out of reach miss it, and Hurricane gives the camera back', async () => {
      const page = await duels();
      const results = await page.evaluate(`['articunoGRG:Hurricane', 'ampharos:Thunder Wave', 'blastoiseB:Water Pulse', 'garchomp:Dragon Rush'].map((id) => {
        const set = window.duel('lugia', id, { chance: true }), { damage, status, ended } = window.play(set, set.moves[0], { apart: 900 });
        return [id, damage, status, ended, !!set.b.camWide];
      })`);
      for (const [id, damage, status, ended, isWide] of results) assert.deepEqual([damage, status, ended, isWide], [0, null, true, false], id);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
