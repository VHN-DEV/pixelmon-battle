// Gengar's looks of its moves (engine patch 66-gengar-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; and all
// of them end and leave Gengar as it was, also when they are broken off midway. So does Mega Gengar.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const sheets = require('../../public/assets/sprites/anims.json'), { anims } = sheets['0094s'], { Idle, ...megaOwn } = sheets['0094m'].anims;
const megaAnims = { ...megaOwn, ...sheets['0094ms'].anims };
const DRAWN = ['Shadow Punch', 'Shadow Claw', 'Lick', 'Phantom Force', 'Hypnosis', 'Confuse Ray', 'Will-O-Wisp', 'Hex', 'Scary Face', 'Taunt'];
const HARMLESS = ['Hypnosis', 'Confuse Ray', 'Will-O-Wisp', 'Scary Face', 'Taunt'];
/** These end with it down, fading: nothing is broken off after them. */
const LAST = ['Explosion', 'Self-Destruct'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/66-gengar-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_GG_LOOKS', 'pbDcActing', 'pbBzHasPoses', `${source}; return PB_GG_ACTS;`)({}, () => {}, () => {});
const ACTED = Object.keys(ACTS).filter((name) => name !== 'Counter'); // (it waits for a blow: below)
/** Those Mega Gengar has all the poses of in the sheet; the others it plays in its own sheets' anims. */
const MEGA_ACTED = ACTED.filter((name) => [...JSON.stringify(ACTS[name]).matchAll(/\["(\w+)",/g)].every(([, pose]) => pose in sheets['0094ms'].anims));

// Runs inside the page (sent as source text): the moves `names`, played by Mega Gengar to their end and broken off.
async function megaInPage(names) {
  const { engine, play, poolOf } = window, arena = engine.ARENAS[0].key, results = {}, wanted = poolOf('gengar').filter(({ name }) => names.includes(name));
  const team = (key, trainer, moves, gimmicks) => ({ name: key, trainer, mons: [key], moves: [moves], monBoons: [['ownmoves']], gimmick: null, gimmicks, bot: true, level: 3 });
  for (let from = 0; from < wanted.length; from += 4) {
    const teams = [team('gengar', 'red', wanted.slice(from, from + 4).map(({ id }) => id), [{ kind: 'mega', mon: 0 }]), team('slowbro', 'blue', poolOf('slowbro').slice(0, 1).map(({ id }) => id), [])];
    const b = engine.createBattle(await engine.loadRankedAssets(engine.battleKeys(teams)), 7, teams, arena);
    while (b.phase !== 'fight') b.step();
    const [user, foe] = b.fighters;
    user.think = foe.think = () => {};
    // (the engine keeps the forms of the battles before: the last is this one's)
    user.megaEvolve(b.speciesTable[Object.keys(b.speciesTable).findLast((key) => key.startsWith('rk_') && b.speciesTable[key].dex === '0094m')]);
    for (let i = 0; i < 60; i++) b.step();
    for (const move of user.moves) {
      const whole = play({ b, user, foe }, move); // (first: a screen that is up cannot be put up again)
      results[move.name] = { ...whole, left: [8, 38].map((breakAt) => play({ b, user, foe }, move, { breakAt }).state) };
    }
  }
  return results;
}

// Runs inside the page (sent as source text): Sucker Punch at a foe that is charging, or Counter, the foe striking Gengar while it waits.
function answerInPage(id) {
  const { b, user, foe, moves } = window.duel('gengar', id), poses = new Set(), isCounter = moves[0].name === 'Counter';
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + (isCounter ? 40 : 60), y: user.y });
  if (!isCounter) window.start(b, foe, user, window.engine.moveObj('groudon:Solar Beam'));
  b.step();
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 500; i++) {
    b.step();
    poses.add(user.anim);
    // (a blow that reaches a Ghost)
    if (isCounter && i === 24) b.hit(foe, user, { name: 'Strike', type: 'water', cat: 'phys', power: 20 }, { frac: 1, kb: 0, kbAng: 0 });
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp, held: user.freezeFrame, alpha: user.alpha ?? 1 };
}

test('the parts of poses that act out a move are there', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of Array.isArray(acts) ? acts : Object.values(acts).flat()) {
      if (!act) continue;
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
});

test("Gengar's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["gengar", "arcanine"], ["slowbro"])`);
    return page;
  };
  /** `names` in `count` parts, as long as each other: each is played in a page of its own, all at once. */
  const parts = (names, count) => Array.from({ length: count }, (_, i) => names.filter((_, n) => n % count === i));
  const checkClean = (moves, poses) => {
    for (const [name, { ended, state, left, poses: played, damage }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      if (!LAST.includes(name)) assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
      for (const broken of LAST.includes(name) ? [] : left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
      assert.ok(played.some((pose) => pose in poses), `${name}: ${played}`);
      if (DRAWN.includes(name)) assert.equal(damage > 0, !HARMLESS.includes(name), `${name}: ${damage} damage`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      await Promise.all([DRAWN, ...parts(ACTED, 3)].map(async (names) => {
        const page = await duels();
        const { missing, moves } = (await page.evaluate(`(${playAll})(["gengar"], ["gengar"], ${JSON.stringify(names)})`)).gengar;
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
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("gengar", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([engine, own], isLucky) => {
          const { damage, ...effects } = engine, { damage: ownDamage, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.02), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.equal(await page.evaluate(`!!window.duel('arcanine', 'cofagrigus:Will-O-Wisp').moves[0].pbOwnSize`), false, 'others keep the look they had');
      assert.equal(await page.evaluate(`!!window.duel('gengar', 'gengarW1:Shadow Ball').moves[0].pbOwnSize`), false, 'its Shadow Ball stays the one it had');
    });

    await t.test('Sucker Punch strikes the foe that was about to; Counter, struck while it waits, strikes back', async () => {
      const page = await duels();
      for (const [name, pose] of [['Sucker Punch', 'PopOut'], ['Counter', 'ShadeJab']]) {
        const id = await page.evaluate(`window.poolOf('gengar').find((move) => move.name === ${JSON.stringify(name)}).id`);
        const { ended, poses, damage, held, alpha } = await page.evaluate(`(${answerInPage})(${JSON.stringify(id)})`);
        assert.ok(ended && damage > 0 && held === null && alpha === 1, `${name}: ${damage} damage`);
        assert.ok(poses.includes(pose), `${name}: ${poses}`);
      }
    });

    await t.test('and so does Mega Gengar, in its own poses', async () => {
      assert.ok(MEGA_ACTED.includes('Protect'));
      await Promise.all(parts([...DRAWN, ...MEGA_ACTED], 2).map(async (part) => {
        const page = await duels(), moves = await page.evaluate(`(${megaInPage})(${JSON.stringify(part)})`);
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(Object.keys(moves).sort(), [...part].sort());
        checkClean(moves, megaAnims);
      }));
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
