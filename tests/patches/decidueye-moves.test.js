// Decidueye's looks of its moves (engine patch 58-decidueye-moves) in the engine, in headless Chrome: they hit as hard and do the same as
// the engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; and
// all of them end and leave Decidueye as it was, also when they are broken off midway.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const sheets = require('../../public/assets/sprites/anims.json'), { anims } = sheets['0724s'], poses = { ...sheets['0724'].anims, ...anims };
const DRAWN = ['Spirit Shackle', 'Shadow Sneak', 'Phantom Force', 'Leaf Blade', 'Leaf Storm', 'Frenzy Plant', 'Grassy Glide', 'Brave Bird', 'Steel Wing', 'Dual Wingbeat'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/58-decidueye-moves/acted-looks.js'), 'utf8');
const { ACTS, ADDS } = new Function('PB_DC_LOOKS', 'pbPkActing', 'pbDcHasPoses', `${source}; return { ACTS: PB_DC_ACTS, ADDS: PB_DC_ADDS };`)({}, () => () => {});
const ACTED = Object.keys(ACTS).filter((name) => name !== 'Sucker Punch'); // (Sucker Punch needs a foe about to strike: below)

// Runs inside the page (sent as source text): Sucker Punch at a foe that is charging.
function suckerPunchInPage() {
  const { b, user, foe, moves } = window.duel('decidueye', 'toxicroak:Sucker Punch'), poses = new Set();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 60, y: user.y });
  window.start(b, foe, user, window.engine.moveObj('groudon:Solar Beam'));
  b.step();
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 400; i++) {
    b.step();
    poses.add(user.anim);
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp, held: user.freezeFrame };
}

test('the parts of poses that act out a move are there, and effects are only added to moves that are acted out', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of acts) {
      if (!act) continue;
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < poses[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  for (const name of Object.keys(ADDS)) assert.ok(name in ACTS, name);
});

test("Decidueye's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["decidueye", "decidueyeHisui"], ["slowbro"])`);
    return page;
  };
  /** `names` in `count` parts, as long as each other: each is played in a page of its own, all at once. */
  const parts = (names, count) => Array.from({ length: count }, (_, i) => names.filter((_, n) => n % count === i));
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      await Promise.all([[...DRAWN, 'Grass Pledge'], ...parts(ACTED, 3)].map(async (names) => {
        const page = await duels();
        const { missing, moves } = (await page.evaluate(`(${playAll})(["decidueye"], ["decidueye"], ${JSON.stringify(names)})`)).decidueye;
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(missing, [], 'it can learn them all');
        for (const [name, { ended, state, left, now, then, told, damage, poses }] of Object.entries(moves)) {
          assert.ok(ended, `${name} ends`);
          assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
          for (const broken of left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
          assert.ok(poses.some((pose) => pose in anims), `${name}: ${poses}`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
          if (names.includes(DRAWN[0])) assert.ok(damage > 0, `${name} deals damage`);
        }
      }));
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      await Promise.all(parts(DRAWN, 3).map(async (names) => {
        const page = await duels(), compared = await page.evaluate(`(${compareLooks})("decidueye", ${JSON.stringify(names)})`);
        for (const [name, throws] of Object.entries(compared))
          throws.forEach(([engine, own], isLucky) => {
            const { damage, gained, ...effects } = engine, { damage: ownDamage, gained: ownGained, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
            assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.05), `${what}: ${ownDamage} of ${damage}`);
            assert.ok(Math.abs(gained - ownGained) <= 2, `${what}: ${ownGained} HP of ${gained}`); // (the recoil)
            assert.deepEqual(ownEffects, effects, what);
          });
      }));
    });

    await t.test('Grass Pledge, the move it did not have, hits as hard as it says', async () => {
      const compared = await (await duels()).evaluate(`(${compareLooks})("decidueye", ["Grass Pledge", "Leaf Storm"])`);
      const [pledge, storm] = ['Grass Pledge', 'Leaf Storm'].map((name) => compared[name][0][1].damage), ratio = pledge / storm;
      assert.ok(Math.abs(ratio - 80 / 130) < 0.05, `80 to 130: ${ratio}`);
    });

    await t.test('Sucker Punch: it is gone, and strikes the foe that was about to', async () => {
      const { ended, poses, damage, held } = await (await duels()).evaluate(`(${suckerPunchInPage})()`);
      assert.ok(ended && damage > 0 && held === null, `${damage} damage`);
      assert.ok(poses.includes('WingCross'), poses.join());
    });

    await t.test('Decidueye of Hisui, drawn otherwise, keeps the looks it had', async () => {
      const page = await duels();
      assert.equal(await page.evaluate(`!!window.duel('decidueye', 'decidueye:Leaf Blade').moves[0].pbOwnSize`), true);
      assert.equal(await page.evaluate(`!!window.duel('decidueyeHisui', 'decidueye:Leaf Blade').moves[0].pbOwnSize`), false);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
