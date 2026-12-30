// Snorlax's looks of its moves (engine patch 111-snorlax-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's; all but those kept as they were are played in its sheet's poses; all of them end and leave it as it was, also when they are
// broken off midway; Pulverizing Pancake, which it did not have, is as strong as it says.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/assets/sprites/anims.json')['0143s'].anims;
const POOL = require('../../public/roster.json')
  .find(({ key }) => key === 'snorlax')
  .pool.map(({ name }) => name);
/** Those with a look of their own, and of them those that are not the engine's playing at all. */
const LOOKS = ['Body Slam', 'Rollout', 'Yawn', 'Rest', 'Swallow', 'Pulverizing Pancake'];
const DRAWN = ['Body Slam', 'Pulverizing Pancake'];
/** Those that stay as the engine has them. */
const KEPT = ['Belly Drum', 'High Horsepower', 'Sleep Talk'];
/** After these it faints, and fades away: they are played last. */
const LAST = ['Explosion', 'Self-Destruct'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/111-snorlax-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_SX_LOOKS', 'pbZrActing', `${source}; return PB_SX_ACTS;`)({}, () => {});
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

// Runs inside the page (sent as source text): Counter, the foe striking Snorlax while it waits.
function counterInPage() {
  const { b, user, foe, moves } = window.duel('snorlax', window.poolOf('snorlax').find(({ name }) => name === 'Counter').id),
    poses = new Set();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 40, y: user.y });
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 500; i++) {
    b.step();
    poses.add(user.anim);
    if (i === 24) b.hit(foe, user, { name: 'Strike', type: 'water', cat: 'phys', power: 20 }, { frac: 1, kb: 0, kbAng: 0 });
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp, held: user.freezeFrame };
}

// Runs inside the page (sent as source text): Swallow with something stocked, without which it fails; the engine's own beside it.
function swallowInPage() {
  return [true, false].map((isOwn) => {
    const { id } = window.poolOf('snorlax').find(({ name }) => name === 'Swallow'),
      set = window.duel('snorlax', id);
    Object.assign(set.user, { hp: Math.round(set.user.maxHp / 4), rkStock: 1 });
    return window.play(set, isOwn ? set.moves[0] : window.engine.moveObj(id));
  });
}

test('the parts of poses that act out a move are there, and every move it has is drawn, acted out or kept', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of Object.values(moveActs).flat().filter(Boolean)) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act))
        assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual([...LOOKS, ...Object.keys(ACTS), ...KEPT].sort(), [...POOL].sort());
});

test("Snorlax's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["snorlax"], ["slowbro"])`);
    return page;
  };
  const playsThem = async (names) => {
    const page = await duels(),
      { missing, moves } = (await page.evaluate(`(${playAll})(["snorlax"], ["snorlax"], ${JSON.stringify(names)})`)).snorlax;
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      for (const after of LAST.includes(name) ? [] : [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
      assert.ok(
        poses.some((pose) => pose in POSES),
        `${name}: ${poses}`,
      );
      if (DRAWN.includes(name)) assert.ok(damage > 0, `${name} strikes`);
      assert.equal(own, DRAWN.includes(name), `${name} is drawn anew`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  try {
    await t.test(
      'each is played to its end in its own poses, and leaves it as it was',
      () =>
      Promise.all(parts([...POOL.filter((name) => ![...KEPT, 'Counter', 'Swallow', ...LAST].includes(name)), ...LAST], 4).map(playsThem)), // prettier-ignore
    );

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(),
        compared = await page.evaluate(
          `(${compareLooks})("snorlax", ${JSON.stringify([...LOOKS.filter((name) => name !== 'Swallow'), 'Giga Impact'])})`,
        );
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      const [pancake, giga] = ['Pulverizing Pancake', 'Giga Impact'].map((name) => compared[name][0][1].damage);
      assert.ok(Math.abs(pancake / giga - 210 / 150) < 0.05, `210 to 150: ${pancake / giga}`);
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('Counter, struck while it waits, strikes back with its belly', async () => {
      const page = await duels(),
        { ended, poses, damage, held } = await page.evaluate(`(${counterInPage})()`);
      assert.ok(ended && held === null, 'it ends');
      assert.ok(poses.includes('BellyBump'), `${poses}`);
      assert.ok(damage > 0, 'it strikes back');
    });

    await t.test("Swallow, with something stocked, gives it back as much as the engine's", async () => {
      const page = await duels(),
        [own, engines] = await page.evaluate(`(${swallowInPage})()`);
      assert.ok(own.ended && own.poses.includes('Gulps'), `${own.poses}`);
      assert.deepEqual(own.state, CLEAN);
      assert.ok(own.gained > 0 && own.gained === engines.gained, `${own.gained} of ${engines.gained}`);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
