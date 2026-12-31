// Meowscarada's looks of its moves (engine patch 106-meowscarada-moves) in the engine, in headless Chrome: they hit as hard and do the
// same as the engine's, and reach as far; all but the one it does asleep are played in its sheet's poses; all of them end and leave it as
// it was, also when they are broken off midway; its Leech Seed wraps up only a foe it can seed; and the move it brings to the engine,
// Tera Blast, strikes from as far.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/assets/sprites/anims.json')['0908s'].anims;
const POOL = require('../../public/roster.json')
  .find(({ key }) => key === 'meowscarada')
  .pool.map(({ name }) => name);
const SHOTS = ['Flower Trick', 'Magical Leaf', 'Leafage', 'Petal Blizzard', 'Dark Pulse']; // (Leafage: its line's, patch 127)
const DRAWN = [...SHOTS, 'Foul Play', 'Thunder Punch', 'Night Slash', 'Quick Attack'];
/** The one the engine lacked. */
const NEW = 'Tera Blast';
/** Those that stay as the engine has them: it does them asleep. */
const KEPT = ['Sleep Talk'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/106-meowscarada-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_MC_LOOKS', 'pbZrActing', 'pbTkAtBlow', `${source}; return PB_MC_ACTS;`)({}, ...Array(2).fill(() => {}));
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

/** Its Sucker Punch at a foe that is charging: the damage, the poses, and how it is left. */
function suckerPunches() {
  const { b, user, foe, moves } = window.duel('meowscarada', 'toxicroak:Sucker Punch'),
    poses = new Set();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 60, y: user.y });
  window.start(b, foe, user, window.engine.moveObj('groudon:Solar Beam'));
  b.step();
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 400; i++) {
    b.step();
    poses.add(user.anim);
  }
  return { damage: 1e5 - foe.hp, poses: [...poses], ended: !user.action, frozen: user.freezeFrame };
}

/** Its Leech Seed on a foe: whether vines were drawn round it, by the pieces of its atlas shown over the foe. */
function wraps(foeKey) {
  const { duel, play, poolOf } = window,
    set = duel('meowscarada', poolOf('meowscarada').find(({ name }) => name === 'Leech Seed').id);
  if (foeKey === 'grass') set.foe.types = ['grass'];
  const added = [],
    add = set.b.visual;
  set.b.visual = function (visual) {
    if (visual.life === 62) added.push(visual);
    return add.apply(this, arguments);
  };
  play(set, set.moves[0], { apart: 100 });
  return added.length;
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

test("Meowscarada's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["meowscarada"], ["slowbro"])`);
    return page;
  };
  const playsThem = async (names) => {
    const page = await duels(),
      { missing, moves } = (await page.evaluate(`(${playAll})(["meowscarada"], ["meowscarada"], ${JSON.stringify(names)})`)).meowscarada;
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
      if ([...DRAWN, NEW].includes(name)) assert.ok(damage > 0, `${name} strikes`);
      assert.equal(own, [...DRAWN, NEW].includes(name), `${name} is drawn anew`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  try {
    await t.test(
      'each is played to its end in its own poses, and leaves it as it was',
      () =>
      Promise.all(parts(POOL.filter((name) => name !== 'Sleep Talk' && name !== 'Sucker Punch'), 4).map(playsThem)), // prettier-ignore
    );

    await t.test("they hit as hard as the engine's own, do the same, and reach 175 px", async () => {
      const compare = async (names) => {
        const page = await duels(),
          compared = await page.evaluate(`(${compareLooks})("meowscarada", ${JSON.stringify(names)})`);
        for (const [name, throws] of Object.entries(compared))
          throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
            const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
            // (the engine plays one of two versions of Thunder Punch, 1 and 1.1 times its power: this lies between)
            assert.ok(
              Math.abs(damage - ownDamage) <= Math.max(4, damage * (name === 'Thunder Punch' ? 0.06 : 0.03)),
              `${what}: ${ownDamage} of ${damage}`,
            );
            assert.deepEqual(ownEffects, effects, what);
          });
        return page;
      };
      const [page] = await Promise.all(parts(DRAWN, 2).map(compare));
      const far = await page.evaluate(`(${(names) => names.map((name) => { const set = window.duel('meowscarada', window.poolOf('meowscarada').find((move) => move.name === name).id); return [name, window.play(set, set.moves[0], { apart: 175 }).damage]; })})(${JSON.stringify([...SHOTS, NEW])})`); // prettier-ignore
      for (const [name, damage] of far) assert.ok(damage > 0, `${name} at 175 px`);
    });

    await t.test('Sucker Punch strikes the foe that was about to', async () => {
      const { damage, poses, ended, frozen } = await (await duels()).evaluate(`(${suckerPunches})()`);
      assert.ok(damage > 0 && ended && frozen == null);
      assert.ok(poses.includes('PalmPunch'), poses.join());
    });

    await t.test('its Leech Seed wraps up a foe, but not one of the Grass type', async () => {
      const page = await duels();
      assert.deepEqual([await page.evaluate(`(${wraps})('usual')`), await page.evaluate(`(${wraps})('grass')`)], [1, 0]);
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
