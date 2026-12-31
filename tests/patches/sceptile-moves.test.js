// Sceptile's looks of its moves (engine patch 122-sceptile-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's; all of them are played in its sheet's poses, end, and leave it as it was, also when they are broken off midway; and so does Mega
// Sceptile, whose Leaf Blade is another. Trailblaze comes down on its foe near and far, and Solar Blade is quicker in the sun.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const ANIMS = require('../../public/assets/sprites/anims.json');
const POSES = {
  sceptile: ANIMS['0254s'].anims,
  sceptilemega: ANIMS['0254ms'].anims,
};
/** (Sleep Talk does nothing awake.) */
const POOL = Object.values(require('../../public/roster.json'))
  .find(({ key }) => key === 'sceptile')
  .pool.map(({ name }) => name)
  .filter((name) => name !== 'Sleep Talk');
const DRAWN = ['Leaf Blade', 'Solar Blade', 'Trailblaze', 'Dragon Pulse'];
/** The engine's playing, with the sheet's seeds for its own. */
const SEED = 'Leech Seed';
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/122-sceptile-moves/acted-looks.js'), 'utf8');
const ACTS = new Function(`${source.split('\nfor (const name in PB_SQ_ACTS)')[0]}; return PB_SQ_ACTS;`)();
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

// Runs inside the page (sent as source text): Trailblaze at foes near and far, all round: [damage, Speed, how high it leapt, how far it ends from the foe].
function leapsInPage(shots) {
  return shots.map(([rival, apart, turn]) => {
    const set = window.duel('sceptile', window.poolOf('sceptile').find(({ name }) => name === 'Trailblaze').id, {
      foes: [rival],
      chance: true,
    });
    const { b, user, foe, moves } = set, { bounds } = b, [x, y] = [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2]; // prettier-ignore
    Object.assign(foe, {
      maxHp: 1e5,
      hp: 1e5,
      x: x + (Math.cos(turn) * apart) / 2,
      y: y + (Math.sin(turn) * apart) / 2,
    });
    Object.assign(user, { x: 2 * x - foe.x, y: 2 * y - foe.y });
    window.start(b, user, foe, moves[0]);
    let highest = 0;
    for (let i = 0; user.action && i < 300; i++) (b.step(), (highest = Math.max(highest, user.z)));
    return {
      ended: !user.action,
      damage: 1e5 - foe.hp,
      speed: user.stages.spe,
      highest,
      z: user.z,
    };
  });
}

// Runs inside the page (sent as source text): Dragon Pulse at foes near and far, all round: whether it ends, the damage, the poses.
function dragonsInPage(shots) {
  return shots.map(([rival, apart, turn]) => {
    const set = window.duel('sceptile', window.poolOf('sceptile').find(({ name }) => name === 'Dragon Pulse').id, { foes: [rival] });
    const { b, user, foe, moves } = set, { bounds } = b, [x, y] = [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2]; // prettier-ignore
    Object.assign(foe, { types: ['water'], maxHp: 1e5, hp: 1e5, x: x + (Math.cos(turn) * apart) / 2, y: y + (Math.sin(turn) * apart) / 2 });
    Object.assign(user, { x: 2 * x - foe.x, y: 2 * y - foe.y });
    window.start(b, user, foe, moves[0]);
    const poses = new Set();
    for (let i = 0; (user.action || i < 120) && i < 300; i++) (b.step(), user.action && poses.add(user.anim));
    return { ended: !user.action, damage: 1e5 - foe.hp, poses: [...poses] };
  });
}

// Runs inside the page (sent as source text): Counter, the foe striking Sceptile while it waits.
function counterInPage() {
  const { b, user, foe, moves } = window.duel('sceptile', window.poolOf('sceptile').find(({ name }) => name === 'Counter').id),
    poses = new Set();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 40, y: user.y });
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 400; i++) {
    if (i === 20) b.hit(foe, user, { name: 'Tackle', type: 'normal', cat: 'phys', power: 40 }, { frac: 1, kb: 0, kbAng: 0 });
    b.step();
    poses.add(user.anim);
  }
  return { ended: !user.action, damage: 1e5 - foe.hp, poses: [...poses] };
}

// Runs inside the page (sent as source text): how many ticks Solar Blade takes, without and with the sun out.
function solarInPage() {
  return [false, true].map((isSunny) => {
    const set = window.duel('sceptile', window.poolOf('sceptile').find(({ name }) => name === 'Solar Blade').id, { chance: true });
    if (isSunny) set.b.weatherAt = () => 'sun';
    window.start(set.b, set.user, set.foe, set.moves[0]);
    let ticks = 0;
    for (; set.user.action && ticks < 400; ticks++) set.b.step();
    return ticks;
  });
}

test('the parts of poses that act out a move are there, and every move it has is drawn or acted out', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of Object.values(moveActs).flat().filter(Boolean)) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act))
        assert.ok(first <= last && last < POSES.sceptile[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual([...DRAWN, SEED, ...Object.keys(ACTS)].sort(), [...POOL].sort());
});

test("Sceptile's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels of `mons`. */
  const duels = async (...mons) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(mons)}, ["slowbro", "wailord", "ribombee"])`);
    return page;
  };
  const playsThem = async (key, names) => {
    const page = await duels(key),
      { missing, moves } = (await page.evaluate(`(${playAll})(["${key}"], ["${key}"], ${JSON.stringify(names)})`))[key];
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, now, then, told, own }] of Object.entries(moves)) {
      const what = `${key}: ${name}`;
      assert.ok(ended, `${what} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${what} leaves it as it was`);
      assert.deepEqual(now, then, `${what} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${what} is`);
      // (the Mega has poses of its own for its Leaf Blade only)
      if (key === 'sceptile' || name === 'Leaf Blade') assert.ok(poses.some((pose) => pose in POSES[key]), `${what}: ${poses}`); // prettier-ignore
      assert.equal(own, DRAWN.includes(name), `${what} is drawn anew`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', () =>
      Promise.all(
        parts(
          POOL.filter((name) => name !== 'Counter'),
          5,
        ).map((names) => playsThem('sceptile', names)),
      ),
    );
    await t.test('and so are those of Mega Sceptile', () => playsThem('sceptilemega', DRAWN));

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const compared = await Promise.all(
        ['sceptile', 'sceptilemega'].map(async (key) => {
          const page = await duels(key),
            results = await page.evaluate(`(${compareLooks})("${key}", ${JSON.stringify(DRAWN)})`);
          assert.deepEqual(page.pageErrors, []);
          return Object.entries(results).map(([name, throws]) => [`${key}: ${name}`, throws]);
        }),
      );
      for (const [name, throws] of compared.flat())
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
    });

    await t.test('Trailblaze leaps at foes near and far, all round, small and giant, comes down, and is faster', async () => {
      const shots = [45, 100, 160].flatMap((apart) =>
        [0, 0.5, 1, 1.5].map((turn) => [apart > 150 ? 'wailord' : apart > 90 ? 'ribombee' : 'slowbro', apart, turn * Math.PI]),
      );
      const page = await duels('sceptile'),
        leaps = await page.evaluate(`(${leapsInPage})(${JSON.stringify(shots)})`);
      assert.deepEqual(page.pageErrors, []);
      leaps.forEach(({ ended, damage, speed, highest, z }, n) =>
        assert.ok(ended && damage > 0 && speed === 1 && highest > 20 && z === 0, `${shots[n]}: ${JSON.stringify(leaps[n])}`),
      );
    });

    await t.test('the dragon of Dragon Pulse comes down on foes near and far, all round, small and giant', async () => {
      const shots = [50, 110, 180].flatMap((apart) =>
        [0, 0.5, 1, 1.5].map((turn) => [apart > 150 ? 'wailord' : apart > 90 ? 'ribombee' : 'slowbro', apart, turn * Math.PI]),
      );
      const page = await duels('sceptile'),
        throws = await page.evaluate(`(${dragonsInPage})(${JSON.stringify(shots)})`);
      assert.deepEqual(page.pageErrors, []);
      throws.forEach(({ ended, damage, poses }, n) =>
        assert.ok(ended && damage > 0 && poses.includes('LoosesDragon'), `${shots[n]}: ${JSON.stringify(throws[n])}`),
      );
    });

    await t.test('Counter, struck while it waits, strikes back', async () => {
      const { ended, damage, poses } = await (await duels('sceptile')).evaluate(`(${counterInPage})()`);
      assert.ok(ended && damage > 0 && poses.includes('GuardArms') && poses.includes('SlamDown'), `${ended} ${damage} ${poses}`);
    });

    await t.test('Solar Blade takes in the light at once when the sun is out', async () => {
      const [ticks, inSun] = await (await duels('sceptile')).evaluate(`(${solarInPage})()`);
      assert.ok(ticks - inSun > 30, `${ticks} and ${inSun} ticks`);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
