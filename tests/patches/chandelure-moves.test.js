// Chandelure's looks of its moves (engine patch 63-chandelure-moves) in the engine, in headless Chrome: they hit as hard and do the same
// as the engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing;
// all of them end and leave Chandelure as it was, also when they are broken off midway.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const { anims } = require('../../public/assets/sprites/anims.json')['0609s'];
const STRIKES = ['Shadow Ball', 'Fire Blast', 'Fire Spin', 'Heat Wave', 'Mystical Fire', 'Hyper Beam', 'Flame Charge', 'Flare Blitz', 'Temper Flare', 'Poltergeist'];
const DRAWN = [...STRIKES, 'Taunt', 'Will-O-Wisp'];
const BURNS = ['Fire Blast', 'Fire Spin', 'Heat Wave', 'Hyper Beam', 'Flame Charge', 'Flare Blitz', 'Temper Flare', 'Flamethrower', 'Overheat', 'Will-O-Wisp']; // orange, when the shiny uses them
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/63-chandelure-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_CH_LOOKS', 'pbDcActing', 'pbChHasPoses', 'pbChRing', `${source}; return PB_CH_ACTS;`)({ 'Will-O-Wisp': () => {} }, () => () => {});

test('the parts of poses that act out a move are there', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of acts) {
      if (!act) continue;
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
});

test('the shiny has every piece of the sheet too', () => {
  const [usual, shiny] = ['', '-shiny'].map((of) => require(`../../public/assets/fx/chandelure-smash${of}.json`));
  assert.deepEqual(shiny, usual);
});

/** Runs in the page. What fires (names in PB_FLAME_COLORS) burn while each move is played and drawn by the usual Chandelure and by the shiny. */
function firesOf(names) {
  const { engine, duel, start, poolOf } = window, view = document.createElement('canvas');
  return names.map((name) =>
    [false, true].map((isShiny) => {
      const { b, user, foe, moves } = duel('chandelure', poolOf('chandelure').find((move) => move.name === name).id), fires = new Set();
      const draw = engine.makeView(view, b, { scale: 0.25, plates: () => false, viewer: () => -1 });
      user.rkShiny = isShiny;
      Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 90, y: user.y });
      start(b, user, foe, moves[0]);
      for (let t = 0; user.action && t < 500; t++) {
        b.step();
        if (t % 4 === 0) draw();
        for (const { pbFlame } of [...b.visuals, ...b.fx.list]) if (pbFlame) fires.add(pbFlame);
      }
      return [...fires];
    }),
  );
}

test("Chandelure's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["chandelure", "slowbro"], ["slowbro"])`);
    return page;
  };
  try {
    const pages = await Promise.all(Array.from({ length: 4 }, duels)); // (both parts use them: loading one takes longer than its moves)
    /** Every page takes its share of `names`, all at once. */
    const share = (names, check) => Promise.all(pages.map((page, i) => check(page, names.filter((_, n) => n % pages.length === i))));
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      await share([...DRAWN, ...Object.keys(ACTS)], async (page, names) => {
        const { missing, moves } = (await page.evaluate(`(${playAll})(["chandelure"], ["chandelure"], ${JSON.stringify(names)})`)).chandelure;
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(missing, [], 'it can learn them all');
        for (const [name, { ended, state, left, now, then, told, damage, poses }] of Object.entries(moves)) {
          assert.ok(ended, `${name} ends`);
          assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
          for (const broken of left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
          assert.ok(poses.some((pose) => pose in anims), `${name}: ${poses}`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
          if (STRIKES.includes(name)) assert.ok(damage > 0, `${name} deals damage`);
        }
      });
    });

    await t.test("the shiny's fire is orange, the other's violet", async () => {
      await share(BURNS, async (page, names) => {
        const fires = await page.evaluate(`(${firesOf})(${JSON.stringify(names)})`);
        assert.deepEqual(page.pageErrors, []);
        names.forEach((name, i) => {
          const isViolet = (fire) => fire === 'purple' || fire === 'ghostly', [usual, shiny] = fires[i];
          assert.ok(!shiny.some(isViolet), `${name}, shiny: ${shiny}`);
          assert.equal(usual.some(isViolet), name !== 'Hyper Beam', `${name}: ${usual}`); // (a beam, not flames)
        });
      });
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      await share(DRAWN, async (page, names) => {
        const compared = await page.evaluate(`(${compareLooks})("chandelure", ${JSON.stringify(names)})`);
        for (const [name, throws] of Object.entries(compared))
          throws.forEach(([engine, own], isLucky) => {
            const { damage, gained, ...effects } = engine, { damage: ownDamage, gained: ownGained, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
            assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.05), `${what}: ${ownDamage} of ${damage}`);
            assert.ok(Math.abs(gained - ownGained) <= 2, `${what}: ${ownGained} HP of ${gained}`); // (the recoil)
            assert.deepEqual(ownEffects, effects, what);
          });
      });
      assert.equal(await pages[0].evaluate(`!!window.duel('slowbro', 'chandelure:Shadow Ball').moves[0].pbOwnSize`), false, 'others keep the look they had');
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
