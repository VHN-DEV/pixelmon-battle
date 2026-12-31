// Gardevoir's looks of its moves (engine patch 89-gardevoir-moves) in the engine, in headless Chrome: they hit as hard and do the same as
// the engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; and
// all of them end and leave Gardevoir as it was, also when they are broken off midway. So does Mega Gardevoir, in the poses it has and in
// its own sheets' anims.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const sheets = require('../../public/assets/sprites/anims.json'), { anims } = sheets['0282s'], { Idle, ...megaOwn } = sheets['0282m'].anims;
const megaAnims = { ...megaOwn, ...sheets['0282ms'].anims };
const DRAWN = ['Moonblast', 'Psyshock', 'Magical Leaf', 'Psybeam', 'Fire Punch', 'Ice Punch', 'Thunder Punch', 'Hypnosis', 'Future Sight', 'Dazzling Gleam', 'Thunderbolt', 'Taunt',
  'Shadow Ball', 'Shadow Sneak', 'Light Screen', 'Reflect', 'Swift', 'Charge Beam', 'Confusion', 'Disarming Voice', 'Disable', 'Telekinesis', 'Teleport'];
const NO_BLOW = ['Hypnosis', 'Future Sight', 'Taunt', 'Light Screen', 'Reflect', 'Disable', 'Telekinesis', 'Teleport']; // (Future Sight's falls later)
/** The engine has two versions of it, 1 and 12% paralysis or 1.1 and 20%, and the dice pick: this is as strong as they are together. */
const APART = { 'Thunder Punch': 0.06 };
/** It is gone meanwhile: only its picture is in the poses, as it goes and comes back. */
const UNSEEN = ['Teleport'];
/** It faints as it ends. */
const LAST = ['Healing Wish'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/89-gardevoir-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_GV_LOOKS', 'pbDcActing', 'pbBzHasPoses', `${source}; return PB_GV_ACTS;`)({}, () => {}, () => {});
const ACTED = Object.keys(ACTS);
/** Those Mega Gardevoir has all the poses of in the sheet; the others it plays in its own sheets' anims. */
const MEGA_ACTED = ACTED.filter((name) => [...JSON.stringify(ACTS[name]).matchAll(/\["(\w+)",/g)].every(([, pose]) => pose in sheets['0282ms'].anims));
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

// Runs inside the page (sent as source text): the moves `names`, played by Mega Gardevoir to their end and broken off.
async function megaInPage(names) {
  const { engine, play, poolOf } = window, arena = engine.ARENAS[0].key, results = {}, wanted = poolOf('gardevoir').filter(({ name }) => names.includes(name));
  const team = (key, trainer, moves, gimmicks) => ({ name: key, trainer, mons: [key], moves: [moves], monBoons: [['ownmoves']], gimmick: null, gimmicks, bot: true, level: 3 });
  for (let from = 0; from < wanted.length; from += 4) {
    const teams = [team('gardevoir', 'red', wanted.slice(from, from + 4).map(({ id }) => id), [{ kind: 'mega', mon: 0 }]), team('slowbro', 'blue', poolOf('slowbro').slice(0, 1).map(({ id }) => id), [])];
    const b = engine.createBattle(await engine.loadRankedAssets(engine.battleKeys(teams)), 7, teams, arena);
    while (b.phase !== 'fight') b.step();
    const [user, foe] = b.fighters;
    user.think = foe.think = () => {};
    // (the engine keeps the forms of the battles before: the last is this one's)
    user.megaEvolve(b.speciesTable[Object.keys(b.speciesTable).findLast((key) => key.startsWith('rk_') && b.speciesTable[key].dex === '0282m')]);
    for (let i = 0; i < 60; i++) b.step();
    for (const move of user.moves) {
      const whole = play({ b, user, foe }, move);
      results[move.name] = { ...whole, own: !!move.pbOwnSize, left: [8, 38].map((breakAt) => play({ b, user, foe }, move, { breakAt }).state) };
      for (let i = 0; i < 90 || b.futures?.some(({ done }) => !done); i++) b.step(); // (what still flies lands, not on the next move's account)
    }
  }
  return results;
}

test('the parts of poses that act out a move are there', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of Array.isArray(acts) ? acts : Object.values(acts).flat()) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
});

test("Gardevoir's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["gardevoir", "espeon"], ["slowbro"])`);
    return page;
  };
  const checkClean = (moves, poses) => {
    for (const [name, { ended, state, left, poses: played, damage }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      if (!LAST.includes(name)) for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
      if (!UNSEEN.includes(name)) assert.ok(played.some((pose) => pose in poses), `${name}: ${played}`);
      if (DRAWN.includes(name)) assert.equal(damage > 0, !NO_BLOW.includes(name), `${name}: ${damage} damage`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      await Promise.all([...parts(DRAWN, 2), ...parts(ACTED, 3)].map(async (names) => {
        const page = await duels(), { missing, moves } = (await page.evaluate(`(${playAll})(["gardevoir"], ["gardevoir"], ${JSON.stringify(names)})`)).gardevoir;
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(missing, [], 'it can learn them all');
        checkClean(moves, anims);
        for (const [name, { now, then, told }] of Object.entries(moves)) {
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
        }
      }));
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("gardevoir", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([engine, own], isLucky) => {
          const { damage, ...effects } = engine, { damage: ownDamage, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * (APART[name] || 0.02)), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.equal(await page.evaluate(`!!window.duel('espeon', 'gardevoirM8:Psyshock').moves[0].pbOwnSize`), false, 'others keep the look they had');
      const in25D = (key) => `import('/view3d/moves/index.js').then(({ Moves3D }) => !!Moves3D.prototype.defOf.call({ K: { cards: true }, env: {} }, 'Shadow Ball', { lastMove: window.duel('${key}', 'espeon:Shadow Ball').moves[0] }))`;
      assert.deepEqual([await page.evaluate(in25D('gardevoir')), await page.evaluate(in25D('espeon'))], [false, true], "the 2.5D view shows Gardevoir's drawing, and its own effect for others");
    });

    await t.test('and so does Mega Gardevoir, in the poses it has', async () => {
      assert.ok(MEGA_ACTED.includes('Energy Ball'));
      await Promise.all(parts([...DRAWN, ...MEGA_ACTED], 2).map(async (part) => {
        const page = await duels(), moves = await page.evaluate(`(${megaInPage})(${JSON.stringify(part)})`);
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(Object.keys(moves).sort(), [...part].sort());
        checkClean(moves, megaAnims);
        for (const [name, { own }] of Object.entries(moves)) assert.equal(own, DRAWN.includes(name), `${name} is its own`);
      }));
    });

    await t.test('Ralts and Kirlia share two of them, in anims of their own', async () => {
      const page = await chrome.newPage(), names = ['Confusion', 'Disarming Voice'], forms = ['ralts', 'kirlia'];
      await page.goto(`${server.url}/manifest.json`);
      await page.evaluate(`(${setUpDuels})(${JSON.stringify(forms)}, ["slowbro"])`);
      const played = await page.evaluate(`(${playAll})(${JSON.stringify(forms)}, ${JSON.stringify(forms)}, ${JSON.stringify(names)})`);
      for (const form of forms) {
        assert.deepEqual(played[form].missing, [], form);
        for (const [name, { ended, own, state, left, poses, now, told }] of Object.entries(played[form].moves)) {
          assert.ok(ended && own && poses.some((pose) => pose !== 'Idle'), `${form}: ${name}: ${poses}`);
          for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${form}: ${name}`);
          assert.deepEqual(told, now, `${form}: the pool tells what ${name} is`);
        }
        for (const [name, throws] of Object.entries(await page.evaluate(`(${compareLooks})("${form}", ${JSON.stringify(names)})`)))
          for (const [engine, own] of throws) assert.deepEqual(own, engine, `${form}: ${name} does what the engine's does`);
      }
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
