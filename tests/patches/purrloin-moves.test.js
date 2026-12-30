// Purrloin's looks of its moves (engine patch 110-purrloin-moves) in the engine, in headless Chrome: they hit as hard and do the same as
// the engine's; all but those it does asleep are played in its sheet's poses; all of them end and leave it as it was, also when they are
// broken off midway. And the two moves the engine lacked, Thief and Assist.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/adventure/anims.json')['0509s'].anims;
const POOL = require('../../public/adventure/species.json').purrloin.pool.map(({ name }) => name);
const NEW = ['Thief', 'Assist'];
const DRAWN = [
  'Night Slash',
  'Shadow Claw',
  'Fury Swipes',
  'Fake Out',
  'Sucker Punch',
  'Fake Tears',
  'Taunt',
  'Sand Attack',
  'Dark Pulse',
  'Play Rough',
  'Charm',
  'Attract',
];
const STRIKES = ['Night Slash', 'Shadow Claw', 'Fury Swipes', 'Fake Out', 'Dark Pulse', 'Play Rough', ...NEW];
/** The engine's playing, in the sheet's poses only when it finds the foe about to strike. */
const WAITS = 'Sucker Punch';
/** Those that stay as the engine has them: it does them asleep. */
const KEPT = ['Rest', 'Sleep Talk'];
/** All it does awake; Fake Out first, as it works only just after Purrloin has come out. */
const PLAYED = ['Fake Out', ...POOL.filter((name) => !['Fake Out', ...KEPT].includes(name))];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/110-purrloin-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_PL_LOOKS', 'pbZrActing', 'pbTkAtBlow', `${source}; return PB_PL_ACTS;`)({}, ...Array(2).fill(() => {}));
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

// Runs inside the page (sent as source text): who comes when Purrloin calls, alone by the throw of the dice, or with `mates` in its team, and what
// type strikes the foe.
function assistInPage(mates = [], isMateOut = false) {
  const id = window.poolOf('purrloin').find(({ name }) => name === 'Assist').id;
  return [true, false].map((chance) => {
    const { b, user, foe, moves } = window.duel('purrloin', id, { chance, mates });
    const bench = b.teams[user.side].mons.filter((mon) => mon !== user);
    if (isMateOut) for (const mon of bench) Object.assign(mon, { hp: 0, fainted: true });
    const before = JSON.stringify(bench.map(({ x, y, z, hidden, anim, hp }) => [x, y, z, hidden, anim, hp]));
    Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 80, y: user.y });
    const types = [],
      hit = b.hit;
    b.hit = (by, target, move, ...rest) => (types.push(move.type), hit.call(b, by, target, move, ...rest));
    window.start(b, user, foe, moves[0]);
    for (let i = 0; user.action && i < 400; i++) b.step();
    const after = JSON.stringify(bench.map(({ x, y, z, hidden, anim, hp }) => [x, y, z, hidden, anim, hp]));
    return { types, damage: 1e5 - foe.hp, isBenchAsBefore: before === after };
  });
}

// Runs inside the page (sent as source text): Sucker Punch as the foe is about to strike.
function suckerPunchInPage() {
  const id = window.poolOf('purrloin').find(({ name }) => name === 'Sucker Punch').id;
  const { b, user, foe, moves } = window.duel('purrloin', id),
    poses = new Set();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 60, y: user.y });
  const strike = foe.moves.find(({ cat }) => cat !== 'status');
  window.start(b, foe, user, strike);
  for (let i = 0; i < 3; i++) b.step();
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 400; i++) {
    b.step();
    poses.add(user.anim);
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp, held: user.freezeFrame ?? null };
}

// Runs inside the page (sent as source text): Thief on a foe with a berry, with held items and without.
function thiefInPage() {
  const id = window.poolOf('purrloin').find(({ name }) => name === 'Thief').id;
  return [true, false].map((items) => {
    const { b, user, foe, moves } = window.duel('purrloin', id);
    Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 60, y: user.y, rkItem: 'sitrusberry', rkItemGone: false });
    Object.assign(user, { rkItem: null });
    Object.assign(b, { rkItems: items, rkItemLog: [] });
    window.start(b, user, foe, moves[0]);
    for (let i = 0; user.action && i < 400; i++) b.step();
    return { user: user.rkItem, foe: foe.rkItemGone ? null : foe.rkItem };
  });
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

test("Purrloin's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["purrloin"], ["slowbro"])`);
    return page;
  };
  const playsThem = async (names) => {
    const page = await duels(),
      { missing, moves } = (await page.evaluate(`(${playAll})(["purrloin"], ["purrloin"], ${JSON.stringify(names)})`)).purrloin;
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
      if (name !== WAITS)
        assert.ok(
          poses.some((pose) => pose in POSES),
          `${name}: ${poses}`,
        );
      if (STRIKES.includes(name)) assert.ok(damage > 0, `${name} strikes`);
      assert.equal(own, [...NEW, ...DRAWN].includes(name) && name !== WAITS, `${name} is drawn anew`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', () => Promise.all(parts(PLAYED, 4).map(playsThem)));

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(),
        compared = await page.evaluate(`(${compareLooks})("purrloin", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('Assist: one of its team comes with its own type; Meowth with its claws or Oshawott with water if there is nobody', async () => {
      const page = await chrome.newPage();
      await page.goto(`${server.url}/manifest.json`);
      await page.evaluate(`(${setUpDuels})(["purrloin", "pikachu"], ["slowbro"])`);
      for (const [args, types] of [['["pikachu"]', ['electric']], ['["pikachu"], true', ['normal', 'water']], ['', ['normal', 'water']]]) {
        const [first, second] = await page.evaluate(`(${assistInPage})(${args})`);
        assert.ok(first.damage > 0 && second.damage > 0, args);
        assert.deepEqual([...new Set([...first.types, ...second.types])].sort(), types, args);
        assert.ok(first.isBenchAsBefore && second.isBenchAsBefore, 'who waits on the bench is not touched');
      } // prettier-ignore
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('Thief takes what the foe holds, where items are held', async () => {
      const [held, none] = await (await duels()).evaluate(`(${thiefInPage})()`);
      assert.deepEqual(held, { user: 'sitrusberry', foe: null });
      assert.deepEqual(none, { user: null, foe: 'sitrusberry' });
    });

    await t.test('Sucker Punch strikes a foe about to strike, in its own poses', async () => {
      const { ended, poses, damage, held } = await (await duels()).evaluate(`(${suckerPunchInPage})()`);
      assert.ok(ended && damage > 0 && held === null, `${damage} damage`);
      assert.ok(
        poses.some((pose) => pose in POSES),
        `${poses}`,
      );
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
