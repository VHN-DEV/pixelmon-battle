// Scolipede's looks of its moves (engine patch 102-scolipede-moves) in the engine, in headless Chrome: they hit as hard and do the same as
// the engine's, and reach as far; all but those it does asleep are played in its sheet's poses; all of them end and leave it as it was,
// also when they are broken off midway; its Protect catches what strikes it, no longer than the engine's; and the move it brings to the
// engine, Poison Tail, strikes and poisons.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/adventure/anims.json')['0545s'].anims;
const POOL = require('../../public/adventure/species.json').scolipede.pool.map(({ name }) => name);
const SHOTS = ['Sludge Bomb', 'Venoshock', 'Pin Missile', 'Rock Tomb'];
const STRONG = ['Iron Tail', ...SHOTS];
const DRAWN = [...STRONG, 'Toxic', 'Swords Dance', 'Protect'];
/** The one the engine lacked. */
const NEW = 'Poison Tail';
/** Those that stay as the engine has them: it does them asleep. */
const KEPT = ['Sleep Talk', 'Rest'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/102-scolipede-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_SC_LOOKS', 'pbZrActing', 'pbTkAtBlow', `${source}; return PB_SC_ACTS;`)({}, ...Array(2).fill(() => {}));
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

/** What Poison Tail does at its unluckiest and at its luckiest: the damage, and the status it leaves. */
function tailStatuses() {
  const { id } = window.poolOf('scolipede').find(({ name }) => name === 'Poison Tail');
  return [false, true].map((chance) => {
    const set = window.duel('scolipede', id, { chance }),
      { damage } = window.play(set, set.moves[0], { apart: 60 });
    return [damage, set.foe.status];
  });
}

/** Its Protect, struck once at tick 40: what the blow did, whether it still stood under it, and for how many ticks it did, whole and ended by a move that breaks it. */
function protects(isOwn) {
  const { engine, duel, start } = window,
    id = window.poolOf('scolipede').find(({ name }) => name === 'Protect').id;
  return [null, 50].map((endAt) => {
    const { b, user, foe, moves } = duel('scolipede', id),
      { hp } = user;
    start(b, user, foe, isOwn ? moves[0] : engine.moveObj(id));
    let stood = 0,
      caught = null;
    for (let i = 0; user.action && i < 300; i++) {
      b.step();
      stood += user.protecting ? 1 : 0;
      if (i === 40) {
        b.hit(foe, user, { name: 'Strike', type: 'normal', cat: 'phys', power: 80 }, { frac: 1, kb: 1, kbAng: 0 });
        caught = { lost: hp - user.hp, protecting: user.protecting };
      }
      if (i === endAt) user.protectEnd12 = true;
    }
    for (let i = 0; i < 20; i++) b.step();
    const before = user.hp;
    b.hit(foe, user, { name: 'Strike', type: 'normal', cat: 'phys', power: 80 }, { frac: 1, kb: 1, kbAng: 0 });
    return { stood, caught, after: before > user.hp };
  });
}

test('the parts of poses that act out a move are there, and every move it has is drawn, acted out or kept', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of Object.values(moveActs).flat()) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act))
        assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual([...DRAWN, NEW, ...Object.keys(ACTS), ...KEPT].sort(), [...POOL].sort());
});

test("Scolipede's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["scolipede"], ["slowbro"])`);
    return page;
  };
  const playsThem = async (names) => {
    const page = await duels(),
      { missing, moves } = (await page.evaluate(`(${playAll})(["scolipede"], ["scolipede"], ${JSON.stringify(names)})`)).scolipede;
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
      assert.equal(
        poses.some((pose) => pose in POSES),
        !KEPT.includes(name),
        `${name}: ${poses}`,
      );
      if (STRONG.includes(name)) assert.ok(damage > 0, `${name} strikes`);
      assert.equal(own, [...DRAWN, NEW].includes(name), `${name} is drawn anew`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  try {
    await t.test(
      'each is played to its end in its own poses, and leaves it as it was',
      () =>
      Promise.all(parts(POOL.filter((name) => name !== 'Sleep Talk'), 4).map(playsThem)), // prettier-ignore
    );

    await t.test("they hit as hard as the engine's own, do the same, and reach 175 px", async () => {
      const compare = async (names) => {
        const page = await duels(),
          compared = await page.evaluate(`(${compareLooks})("scolipede", ${JSON.stringify(names)})`);
        for (const [name, throws] of Object.entries(compared))
          throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
            const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
            assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${what}: ${ownDamage} of ${damage}`);
            assert.deepEqual(ownEffects, effects, what);
          });
        return page;
      };
      const [page] = await Promise.all(parts(DRAWN, 2).map(compare));
      const far = await page.evaluate(`(${(names) => names.map((name) => { const set = window.duel('scolipede', window.poolOf('scolipede').find((move) => move.name === name).id); return [name, window.play(set, set.moves[0], { apart: 175 }).damage]; })})(${JSON.stringify(SHOTS)})`); // prettier-ignore
      for (const [name, damage] of far) assert.ok(damage > 0, `${name} at 175 px`);
    });

    await t.test('Poison Tail strikes, and poisons only when it is lucky', async () => {
      const page = await duels();
      const statuses = await page.evaluate(`(${tailStatuses})()`);
      for (const [damage] of statuses) assert.ok(damage > 0);
      assert.deepEqual(statuses.map(([, status]) => status), [null, 'psn']); // prettier-ignore
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test("its Protect does what the engine's does", async () => {
      const page = await duels(),
        [own, engine] = [await page.evaluate(`(${protects})(true)`), await page.evaluate(`(${protects})(false)`)];
      assert.deepEqual(own, engine);
      assert.deepEqual(own[0].caught, { lost: 0, protecting: true });
      assert.ok(own[0].after && own[1].stood < own[0].stood, 'it ends, and a move that breaks it ends it sooner');
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
