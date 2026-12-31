// Machamp's looks of its moves (engine patch 116-machamp-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's; all but two are played in its sheets' poses; all of them end and leave it as it was, also when they are broken
// off midway. And the three moves the engine lacked: Submission, Low Sweep and Vital Throw. (How it throws a foe it has caught:
// brawlers.test.js.) Machoke and Machop have these three too, in the poses of their own sheets.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/assets/sprites/anims.json')['0068s'].anims;
const POOL = require('../../public/roster.json')
  .find(({ key }) => key === 'machamp')
  .pool.map(({ name }) => name);
const NEW = ['Low Sweep', 'Submission', 'Vital Throw'];
const HOOKS = ['Fire Punch', 'Ice Punch', 'Thunder Punch'];
const STRIKES = ['Close Combat', 'Cross Chop', 'Dynamic Punch', 'Karate Chop', 'Smack Down', 'Superpower', ...HOOKS];
const DRAWN = [...STRIKES, 'Focus Energy'];
/** Those that stay as the engine has them: it does the one asleep, and turns round and round in the other, which no pose of the sheets shows. */
const KEPT = ['Darkest Lariat', 'Sleep Talk'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/116-machamp-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_MH_LOOKS', 'pbZrActing', `${source}; return PB_MH_ACTS;`)({}, () => {});
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

// Runs inside the page (sent as source text): each new move of `by` from near and far, on a foe of its size and on a giant: what it does to both.
function newInPage(by, names) {
  const { duel, start, poolOf } = window;
  return names.map((name) =>
    ['slowbro', 'wailord'].flatMap((rival) =>
      [60, 120, 180].map((apart) => {
        const { b, user, foe, moves } = duel(by, poolOf(by).find((move) => move.name === name).id, { foes: [rival] }), poses = new Set();
        Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + apart, y: user.y });
        user.hp = user.maxHp = 1e5;
        let blows = 0,
          hp = foe.hp;
        start(b, user, foe, moves[0]);
        for (let i = 0; user.action && i < 400; i++) {
          b.step();
          if (foe.hp < hp) blows++;
          if (user.action) poses.add(user.anim);
          hp = foe.hp;
        }
        for (let i = 0; i < 60; i++) b.step();
        const { tilt, hidden, ghost, z } = foe;
        return { ended: !user.action, blows, recoil: (1e5 - user.hp) / (1e5 - foe.hp), speed: foe.stages?.spe || 0, isDown: z < 1, tilt, hidden: !!hidden, ghost: !!ghost, left: [user.tilt || 0, user.z < 1, !!user.ghost, !!user.melee, user.freezeFrame ?? null], poses: poses.size };
      }),
    ),
  );
} // prettier-ignore

// Runs inside the page (sent as source text): Counter, the foe striking Machamp while it waits.
function counterInPage() {
  const { b, user, foe, moves } = window.duel('machamp', window.poolOf('machamp').find(({ name }) => name === 'Counter').id),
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

test('the parts of poses that act out a move are there, and every move it has is drawn, acted out or kept', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of Object.values(moveActs).flat().filter(Boolean)) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act))
        assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual([...NEW, ...DRAWN, ...Object.keys(ACTS), ...KEPT].sort(), [...POOL].sort());
});

test("Machamp's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["machamp", "machoke", "machop"], ["slowbro", "wailord"])`);
    return page;
  };
  const playsThem = async (names) => {
    const page = await duels(),
      { missing, moves } = (await page.evaluate(`(${playAll})(["machamp"], ["machamp"], ${JSON.stringify(names)})`)).machamp;
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
      assert.ok(
        poses.some((pose) => pose in POSES),
        `${name}: ${poses}`,
      );
      if ([...STRIKES, ...NEW].includes(name)) assert.ok(damage > 0, `${name} strikes`);
      assert.equal(own, [...DRAWN, ...NEW].includes(name), `${name} is drawn anew`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  try {
    await t.test(
      'each is played to its end in its own poses, and leaves it as it was',
      () =>
      Promise.all(parts(POOL.filter((name) => ![...KEPT, 'Counter'].includes(name)), 4).map(playsThem)), // prettier-ignore
    );

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const compared = await Promise.all(
        parts(DRAWN, 3).map(async (names) => {
          const page = await duels(),
            found = await page.evaluate(`(${compareLooks})("machamp", ${JSON.stringify(names)})`);
          assert.deepEqual(page.pageErrors, []);
          return Object.entries(found);
        }),
      );
      for (const [name, throws] of compared.flat())
        // (Thunder Punch: the engine plays one of two versions, one a tenth stronger, and this lies between them)
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(
            Math.abs(damage - ownDamage) <= Math.max(4, damage * (name === 'Thunder Punch' ? 0.06 : 0.03)),
            `${what}: ${ownDamage} of ${damage}`,
          );
          assert.deepEqual(ownEffects, effects, what);
        });
    });

    await t.test('Counter, struck while it waits, strikes back', async () => {
      const { ended, poses, damage, held } = await (await duels()).evaluate(`(${counterInPage})()`);
      assert.ok(ended && held === null, 'it ends');
      assert.ok(poses.includes('GuardArms') && poses.includes('PaysBack'), `${poses}`);
      assert.ok(damage > 0, 'it strikes back');
    });

    await t.test('the three new ones strike near and far, small and giant, and let go of the foe', async () => {
      const page = await duels();
      for (const by of ['machamp', 'machoke', 'machop']) {
        const [sweep, roll, toss] = await page.evaluate(`(${newInPage})('${by}', ${JSON.stringify(NEW)})`);
        for (const { ended, isDown, tilt, hidden, ghost, left, poses } of [...sweep, ...roll, ...toss]) {
          assert.deepEqual([ended, isDown, tilt, hidden, ghost], [true, true, 0, false, false], by);
          assert.deepEqual(left, [0, true, false, false, null], `${by} is left as it was`);
          assert.ok(poses > 1, `${by} acts it out, in ${poses} poses`);
        }
        for (const { blows, speed } of sweep) assert.deepEqual([blows, speed], [1, -1], by);
        for (const { blows, recoil } of roll) {
          assert.equal(blows, 1, by);
          assert.ok(Math.abs(recoil - 0.25) < 0.01, `${by}: ${recoil} of the damage`);
        }
        for (const { blows, recoil } of toss) assert.deepEqual([blows, recoil], [1, 0], by);
      }
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
