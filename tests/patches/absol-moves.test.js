// Absol's looks of its moves (engine patch 86-absol-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; and all
// of them end and leave Absol as it was, also when they are broken off midway. So does Mega Absol, in its own sheets' anims, and so does the
// Alternate skin.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const sheets = require('../../public/assets/sprites/anims.json'), { anims } = sheets['0359s'], megaAnims = require('../../public/adventure/anims.json')['0359-0001'].anims;
const DRAWN = ['Slash', 'Iron Tail', 'Aerial Ace', 'Feint Attack', 'Zen Headbutt', 'Throat Chop', 'Air Slash', 'Stone Edge', 'Icy Wind', 'Ice Beam', 'Fire Blast', 'Future Sight', 'Taunt'];
const NO_BLOW = ['Future Sight', 'Taunt']; // (Future Sight's falls later)
/** The engine has two versions of it, one a tenth weaker than the other, and the dice pick: this is the stronger one, five small blows, each rounded. */
const APART = { 'Ice Beam': 0.17 };
/** The engine has two versions of it, and the dice pick: two blades, that miss from as far as here, and three. Absol throws the three. */
const MISSES = 'Air Slash at its unluckiest';
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/86-absol-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_AB_LOOKS', 'pbDcActing', 'pbBzHasPoses', `${source}; return PB_AB_ACTS;`)({}, () => {}, () => {});
/** (Counter waits for a blow: below.) */
const ACTED = Object.keys(ACTS).filter((name) => name !== 'Counter');

// Runs inside the page (sent as source text): Counter, the foe striking Absol while it waits.
function counterInPage() {
  const { b, user, foe, moves } = window.duel('absolNM', window.poolOf('absolNM').find(({ name }) => name === 'Counter').id), poses = new Set();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 40, y: user.y });
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 500; i++) {
    b.step();
    poses.add(user.anim);
    if (i === 24) b.hit(foe, user, { name: 'Strike', type: 'water', cat: 'phys', power: 20 }, { frac: 1, kb: 0, kbAng: 0 });
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp, held: user.freezeFrame };
}

test('the parts of poses that act out a move are there', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of Array.isArray(acts) ? acts : Object.values(acts).flat()) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
});

test("Absol's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["absolNM", "absolmega", "absolalternate", "persian"], ["slowbro"])`);
    return page;
  };
  const checkPlayed = ({ missing, moves }, poses) => {
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses: played, damage, now, then, told }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
      for (const broken of left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
      assert.ok(played.some((pose) => pose in poses && pose !== 'Idle'), `${name}: ${played}`);
      if (DRAWN.includes(name)) assert.equal(damage > 0, !NO_BLOW.includes(name), `${name}: ${damage} damage`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      const parts = [DRAWN, ...[0, 1, 2].map((part) => ACTED.filter((_, n) => n % 3 === part))];
      await Promise.all(parts.map(async (names) => {
        const page = await duels(), { absolNM } = await page.evaluate(`(${playAll})(["absolNM"], ["absolNM"], ${JSON.stringify(names)})`);
        assert.deepEqual(page.pageErrors, []);
        checkPlayed(absolNM, anims);
      }));
    });

    await t.test('and so do Mega Absol, in its own anims, and the Alternate skin', async () => {
      const looks = { absolmega: megaAnims, absolalternate: sheets['0359-0004s'].anims };
      await Promise.all(Object.entries(looks).map(async ([form, poses]) => {
        const page = await duels(), played = await page.evaluate(`(${playAll})(["${form}"], ["${form}"], ${JSON.stringify(DRAWN)})`);
        assert.deepEqual(page.pageErrors, []);
        checkPlayed(played[form], poses);
        for (const [name, { own }] of Object.entries(played[form].moves)) assert.ok(own, `${form}: ${name} is its own`);
      }));
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("absolNM", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([engine, own], isLucky) => {
          const { damage, ...effects } = engine, { damage: ownDamage, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          if (what === MISSES) return;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * (APART[name] || 0.02)), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.equal(await page.evaluate(`!!window.duel('persian', 'persian:Slash').moves[0].pbOwnSize`), false, 'others keep the look they had');
    });

    await t.test('Counter, struck while it waits, strikes back with its horn', async () => {
      const page = await duels(), { ended, poses, damage, held } = await page.evaluate(`(${counterInPage})()`);
      assert.ok(ended && held === null, 'it ends');
      assert.ok(poses.includes('HornCleave'), `${poses}`);
      assert.ok(damage > 0, 'it strikes back');
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
