// Garchomp's looks of its moves (engine patch 65-garchomp-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; and all
// of them end and leave Garchomp as it was, also when they are broken off midway. So does Mega Garchomp.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const sheets = require('../../public/assets/sprites/anims.json'), { anims } = sheets['0445s'], { anims: megaAnims } = sheets['0445zs'];
const DRAWN = ['Dragon Claw', 'Dragon Rush', 'Outrage', 'Dig', 'Stone Edge', 'Sand Tomb', 'Sandstorm'];
const HARMLESS = ['Sandstorm'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/65-garchomp-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_GC_LOOKS', 'pbDcActing', 'pbBzHasPoses', `${source}; return PB_GC_ACTS;`)({}, () => {}, () => {});
const ACTED = [...Object.keys(ACTS), 'Spikes', 'Stealth Rock'];
/** Those Mega Garchomp has all the poses of; the others it plays in its own sheets' anims. */
const MEGA_ACTED = Object.keys(ACTS).filter((name) => [...JSON.stringify(ACTS[name]).matchAll(/\["(\w+)",/g)].every(([, pose]) => pose in megaAnims));

// Runs inside the page (sent as source text): the moves `names`, played by Mega Garchomp to their end and broken off.
async function megaInPage(names) {
  const { engine, play, poolOf } = window, arena = engine.ARENAS[0].key, results = {}, wanted = poolOf('garchomp').filter(({ name }) => names.includes(name));
  const team = (key, trainer, moves, gimmicks) => ({ name: key, trainer, mons: [key], moves: [moves], monBoons: [['ownmoves']], gimmick: null, gimmicks, bot: true, level: 3 });
  for (let from = 0; from < wanted.length; from += 4) {
    const teams = [team('garchomp', 'red', wanted.slice(from, from + 4).map(({ id }) => id), [{ kind: 'mega', mon: 0 }]), team('slowbro', 'blue', poolOf('slowbro').slice(0, 1).map(({ id }) => id), [])];
    const b = engine.createBattle(await engine.loadRankedAssets(engine.battleKeys(teams)), 7, teams, arena);
    while (b.phase !== 'fight') b.step();
    const [user, foe] = b.fighters;
    user.think = foe.think = () => {};
    // (the engine keeps the forms of the battles before: the last is this one's)
    user.megaEvolve(b.speciesTable[Object.keys(b.speciesTable).findLast((key) => key.startsWith('rk_') && b.speciesTable[key].dex === '0445z')]);
    for (let i = 0; i < 60; i++) b.step();
    for (const move of user.moves) {
      const whole = play({ b, user, foe }, move); // (first: a screen that is up cannot be put up again)
      results[move.name] = { ...whole, left: [8, 38].map((breakAt) => play({ b, user, foe }, move, { breakAt }).state) };
    }
  }
  return results;
}

test('the parts of poses that act out a move are there', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of Array.isArray(acts) ? acts : Object.values(acts).flat()) {
      if (!act) continue;
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
});

test("Garchomp's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["garchomp", "arcanine"], ["slowbro"])`);
    return page;
  };
  /** `names` in `count` parts, as long as each other: each is played in a page of its own, all at once. */
  const parts = (names, count) => Array.from({ length: count }, (_, i) => names.filter((_, n) => n % count === i));
  const checkClean = (moves, poses) => {
    for (const [name, { ended, state, left, poses: played, damage }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
      for (const broken of left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
      assert.ok(played.some((pose) => pose in poses), `${name}: ${played}`);
      if (DRAWN.includes(name)) assert.equal(damage > 0, !HARMLESS.includes(name), `${name}: ${damage} damage`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      await Promise.all([DRAWN, ...parts(ACTED, 3)].map(async (names) => {
        const page = await duels();
        const { missing, moves } = (await page.evaluate(`(${playAll})(["garchomp"], ["garchomp"], ${JSON.stringify(names)})`)).garchomp;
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
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("garchomp", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([engine, own], isLucky) => {
          const { damage, ...effects } = engine, { damage: ownDamage, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.02), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.equal(await page.evaluate(`!!window.duel('arcanine', 'garchomp:Dig').moves[0].pbOwnSize`), false, 'others keep the look they had');
    });

    await t.test('Outrage leaves it confused, and Sandstorm a sandstorm', async () => {
      const page = await duels();
      const [isConfused, isStormy] = await page.evaluate(`['garchomp:Outrage', 'dugtrio:Sandstorm'].map((id, i) => {
        const set = window.duel('garchomp', id, { chance: true });
        window.play(set, set.moves[0]);
        return i ? !!set.b.sand11 : set.user.confusedT > 0;
      })`);
      assert.ok(isConfused);
      assert.ok(isStormy);
    });

    await t.test('and so does Mega Garchomp, in its own poses', async () => {
      const names = [...DRAWN, ...MEGA_ACTED];
      assert.ok(MEGA_ACTED.includes('Earthquake'));
      await Promise.all(parts(names, 2).map(async (part) => {
        const page = await duels(), moves = await page.evaluate(`(${megaInPage})(${JSON.stringify(part)})`);
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(Object.keys(moves).sort(), [...part].sort());
        checkClean(moves, part.some((name) => name === 'Sandstorm') ? { ...megaAnims, Rotate: 1 } : megaAnims); // (it spins in its own sheets' anim)
      }));
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
