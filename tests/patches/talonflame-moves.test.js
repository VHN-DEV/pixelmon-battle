// Talonflame's looks of its moves (engine patch 55-talonflame-moves) in the engine, in headless Chrome: they hit as hard and do the same
// as the engine's, on it and on nobody else; they are played in the sheet's poses, those drawn standing only on the ground; and all of
// them end and leave Talonflame as it was, also when they are broken off midway.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = Object.keys(require('../../public/assets/sprites/anims.json')['0663s'].anims);
/** The frames it stands on the ground in, legs straight. */
const STANDING = /^(BeakJab|BeakRise|LowBeak|FireBreath|FlameRush [0-378]$)/;
const LOOKS = [
  'Brave Bird', 'Flame Charge', 'Flare Blitz', 'Steel Wing', 'Temper Flare',
  'Flamethrower', 'Heat Wave', 'Fire Spin', 'Overheat',
  'Razor Wind', 'Air Cutter', 'Acrobatics', 'Dual Wingbeat',
  'Tailwind', 'Defog', 'Taunt', 'Swords Dance', 'Bulk Up',
];

// Runs inside the page (sent as source text): Temper Flare calm, and after a move of its that failed.
function temperInPage() {
  const set = window.duel('talonflame', 'greatTusk:Temper Flare', { chance: false }), calm = window.play(set, set.moves[0]).damage;
  set.user.rkCurFailed = true; // (the engine's note of it)
  return { calm, furious: window.play(set, set.moves[0]).damage };
}

test("Talonflame's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["talonflame", "infernape"], ["slowbro"])`);

    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      const { missing, moves } = (await page.evaluate(`(${playAll})(["talonflame"], ["talonflame"], ${JSON.stringify(LOOKS)})`)).talonflame;
      assert.deepEqual(missing, [], 'it can learn them all');
      for (const [name, { ended, state, left, now, then, told, damage, poses, aloft }] of Object.entries(moves)) {
        assert.ok(ended, `${name} ends`);
        assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
        for (const broken of left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
        assert.ok(poses.some((pose) => POSES.includes(pose)), `${name}: ${poses}`);
        assert.deepEqual(aloft.filter((pose) => STANDING.test(pose)), [], `${name}: it stands on nothing`);
        assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
        assert.deepEqual(told, now, `the pool tells what ${name} is`);
        if (now[3] > 0) assert.ok(damage > 0, `${name} deals damage`);
      }
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const compared = await page.evaluate(`(${compareLooks})("talonflame", ${JSON.stringify(LOOKS)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([engine, own], isLucky) => {
          const { damage, gained, ...effects } = engine, { damage: ownDamage, gained: ownGained, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.02), `${what}: ${ownDamage} of ${damage}`);
          assert.ok(Math.abs(gained - ownGained) <= 2, `${what}: ${ownGained} HP of ${gained}`); // (the recoil)
          assert.deepEqual(ownEffects, effects, what);
        });
    });

    await t.test('Temper Flare is twice as strong after a move that failed', async () => {
      const { calm, furious } = await page.evaluate(`(${temperInPage})()`);
      assert.ok(Math.abs(furious / calm - 2) < 0.05, `${furious} and ${calm}`);
    });

    await t.test('others keep the look they had', async () => {
      assert.equal(await page.evaluate(`!!window.duel('infernape', 'infernape:Flare Blitz').moves[0].pbOwnSize`), false);
    });

    assert.deepEqual(page.pageErrors, []);
  } finally {
    server.stop();
    await chrome.close();
  }
});
