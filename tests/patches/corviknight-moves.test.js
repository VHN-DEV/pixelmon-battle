// Corviknight's looks of its moves (engine patch 87-corviknight-moves) in the engine, in headless Chrome: they hit as hard and do the same
// as the engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; it
// comes down to the ground for the poses it stands in; Steel Beam costs it half its HP; and all of them end and leave it as it was, also when
// they are broken off midway.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const { anims } = require('../../public/assets/sprites/anims.json')['0823s'];
const DRAWN = ['Flash Cannon', 'Steel Beam', 'Air Slash', 'Hurricane', 'Taunt', 'Take Down', 'Aerial Ace', 'Air Cutter', 'Steel Wing', 'Dual Wingbeat'];
/** The engine has two versions of it, and the dice pick: two blades, that miss from as far as here, and three. Corviknight throws the three. */
const MISSES = 'Air Slash at its unluckiest';
/** What the site drew for Corviknight itself. */
const OF_THE_SITE = ['Iron Head', 'Brave Bird', 'Drill Peck', 'Body Press'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/87-corviknight-moves/acted-looks.js'), 'utf8');
const { acts: ACTS, stands: STANDS } = new Function('PB_CK_LOOKS', 'pbDcActing', 'pbBzHasPoses', `${source}; return { acts: PB_CK_ACTS, stands: PB_CK_STANDS };`)({}, () => {}, () => {});

// Runs inside the page (sent as source text): how high it is over the ground as it fires `name`, and the HP it costs it.
function firedFrom(name) {
  const { b, user, foe, moves } = window.duel('corviknightM', window.poolOf('corviknightM').find((move) => move.name === name).id), before = user.hp;
  Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
  user.setFlying(true);
  user.z = 20;
  window.start(b, user, foe, moves[0]);
  let height = null;
  for (let i = 0; user.action && i < 500; i++) {
    b.step();
    if (height === null && foe.hp < 1e5) height = user.z;
  }
  return { height, cost: before - user.hp, half: Math.ceil(user.maxHp / 2), rises: user.hoverTarget };
}

test('the parts of poses that act out a move are there', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of (Array.isArray(acts) ? acts : Object.values(acts).flat()).filter(Boolean)) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  for (const pose of STANDS) assert.ok(anims[pose], pose);
});

test("Corviknight's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["corviknightM", "skarmory"], ["slowbro"])`);
    return page;
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      const acted = Object.keys(ACTS), parts = [DRAWN, ...[0, 1].map((part) => acted.filter((_, n) => n % 2 === part))];
      await Promise.all(parts.map(async (names) => {
        const page = await duels(), { corviknightM } = await page.evaluate(`(${playAll})(["corviknightM"], ["corviknightM"], ${JSON.stringify(names)})`);
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(corviknightM.missing, [], 'it can learn them all');
        for (const [name, { ended, state, left, poses, damage, now, then, told }] of Object.entries(corviknightM.moves)) {
          assert.ok(ended, `${name} ends`);
          assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
          for (const broken of left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
          assert.ok(poses.some((pose) => pose in anims && pose !== 'Idle'), `${name}: ${poses}`);
          if (DRAWN.includes(name)) assert.equal(damage > 0, name !== 'Taunt', `${name}: ${damage} damage`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
        }
      }));
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("corviknightM", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          if (what === MISSES) return;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.02), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      const looks = await page.evaluate(`Object.fromEntries(window.poolOf('corviknightM').map(({ id, name }) => [name, 'pbOwnSize' in window.duel('corviknightM', id).moves[0]]))`);
      for (const name of [...DRAWN, ...Object.keys(ACTS)]) assert.ok(looks[name], `${name} has a look of its own`);
      for (const name of OF_THE_SITE) assert.ok(!looks[name], `${name} stays as the site drew it`);
    });

    await t.test('it fires its beams from the ground, and Steel Beam costs it half its HP', async () => {
      const page = await duels();
      for (const name of ['Flash Cannon', 'Steel Beam']) {
        const { height, cost, half, rises } = await page.evaluate(`(${firedFrom})(${JSON.stringify(name)})`);
        assert.ok(height < 4, `${name}: ${height} over the ground`);
        assert.equal(cost, name === 'Steel Beam' ? half : 0, name);
        assert.equal(rises, null, 'then it may rise again');
      }
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
