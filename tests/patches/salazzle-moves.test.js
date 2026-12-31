// Salazzle's and Salandit's looks of moves and Venom Drench (engine patch 120-salazzle-moves) in the engine, in headless Chrome: the looks hit
// as hard and do the same as the engine's; all are played to their end in anims of the Pokémon's own and leave it as it was, also when they
// are broken off midway; Venom Drench lowers three stats of a poisoned foe, and only of one, and the computer wants it only then.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

/** The moves patch 120 is about, by who has them. */
const MOVES = {
  salandit: ['Toxic', 'Venoshock', 'Venom Drench'],
  salazzle: ['Toxic', 'Venoshock', 'Cross Poison', 'Venom Drench'],
  salazzletotem: ['Toxic', 'Venoshock', 'Cross Poison', 'Venom Drench'],
};
const FORMS = Object.keys(MOVES);

/** Runs in the page: Venom Drench on a foe with that `status`, and what it lowers; the worth it had to the computer before. */
function drench(status) {
  const { b, user, foe, moves } = window.duel('salazzle', 'pbSalazzleMoves:Venom Drench', { foes: ['slowbro'] });
  for (let i = 0; i < 60; i++) b.step();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, status });
  const worth = moves[0].utility(user, foe);
  window.start(b, user, foe, moves[0]);
  for (let i = 0; i < 300 && user.action; i++) b.step();
  return { worth, lowered: Object.entries(foe.stages || {}).filter(([, stage]) => stage) };
}

test("Salazzle's and Salandit's venom", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome(); // prettier-ignore
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(FORMS)}, ["slowbro"])`);

    await t.test('each is played to its end in their own anims, and leaves them as they were', async () => {
      for (const form of FORMS) {
        const { missing, moves } = (await page.evaluate(`(${playAll})(["${form}"], ["${form}"], ${JSON.stringify(MOVES[form])})`))[form];
        assert.deepEqual(missing, [], `${form} can learn them`);
        for (const [name, { ended, state, left, poses, now, then, told }] of Object.entries(moves)) {
          assert.ok(ended, `${form}: ${name} ends`);
          for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${form}: ${name} leaves it as it was`);
          assert.ok(poses.includes('Charge') && poses.some((pose) => /Shoot|Attack/.test(pose)), `${form}: ${name}: ${poses}`);
          assert.deepEqual(now, then, `${form}: ${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
        }
      }
    });

    await t.test("the looks hit as hard as the engine's own, and do the same", async () => {
      for (const form of ['salandit', 'salazzle'])
        for (const [name, throws] of Object.entries(
          await page.evaluate(`(${compareLooks})("${form}", ${JSON.stringify(MOVES[form].slice(0, -1))})`),
        ))
          throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
            const what = `${form}: ${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
            assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${what}: ${ownDamage} of ${damage}`);
            assert.deepEqual(ownEffects, effects, what);
          });
    });

    await t.test('Venom Drench lowers Attack, Sp. Atk and Speed of a poisoned foe, and does nothing to another', async () => {
      const poisoned = await page.evaluate(`(${drench})('psn')`), healthy = await page.evaluate(`(${drench})(null)`); // prettier-ignore
      assert.deepEqual(poisoned.lowered.sort(), [['atk', -1], ['spa', -1], ['spe', -1]]); // prettier-ignore
      assert.deepEqual(healthy.lowered, []);
      assert.ok(poisoned.worth > 40 && healthy.worth === 0, `worth ${poisoned.worth} and ${healthy.worth}`);
    });
    assert.deepEqual(page.pageErrors, []);
  } finally {
    server.stop();
    await chrome.close();
  }
});
