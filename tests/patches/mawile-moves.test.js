// Mawile's looks of its moves (engine patch 71-mawile-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; and all
// of them end and leave Mawile as it was, also when they are broken off midway. So does Mega Mawile, in its own sheets' anims.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const sheets = require('../../public/assets/sprites/anims.json'), { anims } = sheets['0303s'], megaAnims = sheets['0303m'].anims;
const DRAWN = ['Flash Cannon', 'Ice Beam', 'Fairy Wind', 'Play Rough', 'Taunt'];
/** The engine has two versions of it, one a tenth weaker than the other, and the dice pick: this is the stronger one, five small blows, each rounded. */
const APART = { 'Ice Beam': 0.17 };
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/71-mawile-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_MW_LOOKS', 'pbDcActing', 'pbBzHasPoses', `${source}; return PB_MW_ACTS;`)({}, () => {}, () => {});
/** (Counter waits for a blow; Swallow needs something stockpiled: below; Stealth Rock is laid only on the foe's side of the field.) */
const ACTED = Object.keys(ACTS).filter((name) => !['Counter', 'Swallow', 'Stealth Rock'].includes(name));

// Runs inside the page (sent as source text): Counter, the foe striking Mawile while it waits, Swallow after two Stockpiles, Stealth Rock on the foe's side.
function readyInPage(name) {
  const { b, user, foe, moves } = window.duel('mawile', window.poolOf('mawile').find((move) => move.name === name).id), poses = new Set(), middle = (b.bounds.minX + b.bounds.maxX) / 2;
  Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
  if (name === 'Counter') Object.assign(foe, { x: user.x + 40, y: user.y });
  if (name === 'Swallow') Object.assign(user, { rkStock: 2, hp: user.maxHp * 0.4 });
  if (name === 'Stealth Rock') Object.assign(user, { x: middle + 30 }), Object.assign(foe, { x: middle + 150, y: user.y });
  const own = user.hp;
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 500; i++) {
    b.step();
    poses.add(user.anim);
    if (name === 'Counter' && i === 24) b.hit(foe, user, { name: 'Strike', type: 'water', cat: 'phys', power: 20 }, { frac: 1, kb: 0, kbAng: 0 });
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp, gained: user.hp - own, held: user.freezeFrame };
}

test('the parts of poses that act out a move are there', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of Array.isArray(acts) ? acts : Object.values(acts).flat()) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
});

test("Mawile's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["mawile", "mawilemega", "swirlix"], ["slowbro"])`);
    return page;
  };
  const checkPlayed = ({ missing, moves }, poses) => {
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses: played, damage, now, then, told }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
      for (const broken of left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
      assert.ok(played.some((pose) => pose in poses && pose !== 'Idle'), `${name}: ${played}`);
      if (DRAWN.includes(name)) assert.equal(damage > 0, name !== 'Taunt', `${name}: ${damage} damage`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      const parts = [DRAWN, ...[0, 1, 2].map((part) => ACTED.filter((_, n) => n % 3 === part))];
      await Promise.all(parts.map(async (names) => {
        const page = await duels(), { mawile } = await page.evaluate(`(${playAll})(["mawile"], ["mawile"], ${JSON.stringify(names)})`);
        assert.deepEqual(page.pageErrors, []);
        checkPlayed(mawile, anims);
      }));
    });

    await t.test('and so does Mega Mawile, in its own anims', async () => {
      const page = await duels(), { mawilemega } = await page.evaluate(`(${playAll})(["mawilemega"], ["mawilemega"], ${JSON.stringify(DRAWN)})`);
      assert.deepEqual(page.pageErrors, []);
      checkPlayed(mawilemega, megaAnims);
      for (const [name, { own }] of Object.entries(mawilemega.moves)) assert.ok(own, `${name} is its own`);
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("mawile", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([engine, own], isLucky) => {
          const { damage, ...effects } = engine, { damage: ownDamage, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * (APART[name] || 0.02)), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.equal(await page.evaluate(`!!window.duel('swirlix', 'pbCommonMoves:Fairy Wind').moves[0].pbOwnSize`), false, 'others keep the look they had');
    });

    await t.test('Counter, struck while it waits, strikes back; Swallow heals out of its jaws; Stealth Rock is batted over', async () => {
      const page = await duels();
      for (const [name, pose] of [['Counter', 'JawSlam'], ['Swallow', 'UpBite'], ['Stealth Rock', 'JawSwing']]) {
        const { ended, poses, damage, gained, held } = await page.evaluate(`(${readyInPage})(${JSON.stringify(name)})`);
        assert.ok(ended && held === null, `${name} ends`);
        assert.ok(poses.includes(pose), `${name}: ${poses}`);
        if (name === 'Counter') assert.ok(damage > 0, 'Counter strikes back');
        if (name === 'Swallow') assert.ok(gained > 0, 'Swallow heals');
      }
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
