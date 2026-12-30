// Lopunny's looks of its moves (engine patch 103-lopunny-moves) in the engine, in headless Chrome: its Charm does the same as the engine's;
// all its other moves are played in the poses of its sheets, on Mega Lopunny in the two it has and its own sheets' anims; Attract makes the
// target fall in love; and all of them end and leave it as it was, also when they are broken off midway.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const sheets = require('../../public/assets/sprites/anims.json'),
  POSES = sheets['0428s'].anims,
  MEGA_POSES = sheets['0428ms'].anims;
const POOL = require('../../public/roster.json').find(({ key }) => key === 'lopunny').pool.map(({ name }) => name); // prettier-ignore
/** The move the engine lacked. */
const NEW = 'Attract';
const DRAWN = ['Charm'];
/** It does it asleep, as the engine has it. */
const KEPT = ['Sleep Talk'];
/** It waits for a blow: below. */
const WAITS = 'Mirror Coat';
/** It faints as it ends: played after all others. */
const LAST = ['Healing Wish'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/103-lopunny-moves/acted-looks.js'), 'utf8');
const [ACTS, MEGA_ACTS] = new Function(
  'PB_LP_LOOKS',
  'pbZrActing',
  'pbTkAtBlow',
  'pbBzTurnsTo',
  `${source}; return [PB_LP_ACTS, PB_LP_MEGA_ACTS];`,
)(
  {},
  () => {},
  () => ({}),
  () => {},
);
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

// Runs inside the page (sent as source text): the moves `names`, played by Mega Lopunny to their end and broken off.
async function megaInPage(names) {
  const { engine, play, poolOf } = window,
    arena = engine.ARENAS[0].key,
    results = {},
    wanted = poolOf('lopunny').filter(({ name }) => names.includes(name));
  const team = (key, trainer, moves, gimmicks) => ({
    name: key,
    trainer,
    mons: [key],
    moves: [moves],
    monBoons: [['ownmoves']],
    gimmick: null,
    gimmicks,
    bot: true,
    level: 3,
  });
  for (let from = 0; from < wanted.length; from += 4) {
    const teams = [
      team(
        'lopunny',
        'red',
        wanted.slice(from, from + 4).map(({ id }) => id),
        [{ kind: 'mega', mon: 0 }],
      ),
      team(
        'slowbro',
        'blue',
        poolOf('slowbro')
          .slice(0, 1)
          .map(({ id }) => id),
        [],
      ),
    ];
    const b = engine.createBattle(await engine.loadRankedAssets(engine.battleKeys(teams)), 7, teams, arena);
    while (b.phase !== 'fight') b.step();
    const [user, foe] = b.fighters;
    user.think = foe.think = () => {};
    // (the engine keeps the forms of the battles before: the last is this one's)
    user.megaEvolve(
      b.speciesTable[Object.keys(b.speciesTable).findLast((key) => key.startsWith('rk_') && b.speciesTable[key].dex === '0428m')],
    );
    for (let i = 0; i < 60; i++) b.step();
    for (const move of user.moves) {
      const whole = play({ b, user, foe }, move);
      results[move.name] = { ...whole, left: [8, 38].map((breakAt) => play({ b, user, foe }, move, { breakAt }).state) };
      for (let i = 0; i < 90 || b.futures?.some(({ done }) => !done); i++) b.step(); // (what still flies lands, not on the next move's account)
    }
  }
  return results;
}

// Runs inside the page (sent as source text): the foe struck by Attract as it is, protected, and behind a substitute; how long it is love-struck.
function attractInPage() {
  const id = window.poolOf('lopunny').find(({ name }) => name === 'Attract').id;
  return [{}, { protecting: true }, { sub: { hp: 50, maxHp: 50 } }].map((guard) => {
    const { b, user, foe, moves } = window.duel('lopunny', id);
    Object.assign(foe, { x: user.x + 60, y: user.y, stagger: 0 }, guard);
    window.start(b, user, foe, moves[0]);
    let longest = 0;
    for (let i = 0; i < 400; i++) {
      if (guard.protecting) foe.protecting = true;
      b.step();
      longest = Math.max(longest, foe.stagger);
    }
    return { longest, ended: !user.action, after: foe.stagger };
  });
}

// Runs inside the page (sent as source text): the foe strikes it with a special move while it waits in its Mirror Coat.
function mirrorCoatInPage() {
  const id = window.poolOf('lopunny').find(({ name }) => name === 'Mirror Coat').id;
  const { b, user, foe, moves } = window.duel('lopunny', id),
    poses = new Set();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 40, y: user.y });
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 400; i++) {
    b.step();
    poses.add(user.anim);
    if (i === 24) b.hit(foe, user, { name: 'Strike', type: 'normal', cat: 'spec', power: 20 }, { frac: 1, kb: 0, kbAng: 0 });
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp, held: user.freezeFrame };
}

test('the parts of poses that act out a move are there, and every move it has is drawn, acted out or kept', () => {
  for (const [acts, poses] of [
    [ACTS, POSES],
    [MEGA_ACTS, MEGA_POSES],
  ])
    // prettier-ignore
    for (const [name, moveActs] of Object.entries(acts))
      for (const act of Object.values(moveActs).flat().filter(Boolean)) {
        assert.ok(0 in act, `${name}: something to do from the start`);
        for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < poses[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
      }
  assert.deepEqual([NEW, ...DRAWN, ...Object.keys(ACTS), ...KEPT].sort(), [...POOL].sort());
});

test("Lopunny's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["lopunny"], ["slowbro"])`);
    return page;
  };
  const playsThem = async (names) => {
    const page = await duels(),
      { missing, moves } = (await page.evaluate(`(${playAll})(["lopunny"], ["lopunny"], ${JSON.stringify(names)})`)).lopunny;
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, now, then, told, own }] of Object.entries(moves)) {
      if (!LAST.includes(name)) {
        assert.ok(ended, `${name} ends`);
        for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
      }
      assert.ok(
        poses.some((pose) => pose in POSES),
        `${name}: ${poses}`,
      );
      assert.equal(own, [NEW, ...DRAWN].includes(name), `${name} is drawn anew`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  const playsMega = async (names) => {
    const page = await duels(),
      moves = await page.evaluate(`(${megaInPage})(${JSON.stringify(names)})`);
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(Object.keys(moves).sort(), [...names].sort());
    for (const [name, { ended, state, left, poses }] of Object.entries(moves)) {
      assert.ok(ended, `Mega: ${name} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `Mega: ${name} leaves it as it was`);
      if (name in MEGA_ACTS)
        assert.ok(
          poses.some((pose) => pose in MEGA_POSES),
          `Mega: ${name}: ${poses}`,
        );
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was; so does Mega Lopunny', () => {
      const played = POOL.filter((name) => ![...KEPT, ...LAST, WAITS].includes(name));
      return Promise.all([...parts([...played, ...LAST], 3).map(playsThem), ...parts(played, 2).map(playsMega)]);
    });

    await t.test("Charm does the same as the engine's", async () => {
      const page = await duels(),
        compared = await page.evaluate(`(${compareLooks})("lopunny", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared)) for (const [engine, own] of throws) assert.deepEqual(own, engine, name);
    });

    await t.test('Attract makes the target fall in love, but for one that protects itself or has a substitute', async () => {
      const [bare, ...guarded] = await (await duels()).evaluate(`(${attractInPage})()`);
      assert.ok(bare.ended && bare.longest >= 90 && bare.after === 0, JSON.stringify(bare));
      for (const { ended, longest } of guarded) assert.ok(ended && longest < 60, `${longest} ticks`);
    });

    await t.test('Mirror Coat: struck while it waits, it strikes back', async () => {
      const { ended, poses, damage, held } = await (await duels()).evaluate(`(${mirrorCoatInPage})()`);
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
