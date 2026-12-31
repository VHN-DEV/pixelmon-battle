// Blastoise's looks of its moves (engine patch 59-blastoise-moves) in the engine, in headless Chrome: they hit as hard and do the same as
// the engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; all
// of them end and leave Blastoise as it was, also when they are broken off midway; its skin and its Mega form play them too.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const { anims } = require('../../public/assets/sprites/anims.json')['0009s'];
const DRAWN = [
  'Hydro Pump', 'Water Gun', 'Hydro Cannon', 'Water Pulse', 'Ice Beam', 'Water Spout', 'Whirlpool', 'Water Pledge',
  'Skull Bash', 'Aqua Jet', 'Wave Crash', 'Flip Turn', 'Aqua Tail', 'Rapid Spin', 'Gyro Ball',
]; // prettier-ignore
/** The engine has two versions of these, one weaker than the other, and the dice pick: Blastoise's is the stronger one. */
const APART = { 'Ice Beam': 0.09, 'Water Spout': 0.3 };
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/59-blastoise-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_BL_LOOKS', 'pbPkActing', 'pbBlHasPoses', `${source}; return PB_BL_ACTS;`)({}, () => () => {});
/** Without those that wait for a blow (below); Fake Out first, as it works only just after Blastoise has come out. */
const ACTED = ['Fake Out', ...Object.keys(ACTS).filter((name) => !['Fake Out', 'Counter', 'Mirror Coat'].includes(name))];

// Runs inside the page (sent as source text): Counter or Mirror Coat (`id`), the foe striking it while it waits.
function counterInPage(id, cat) {
  const { b, user, foe, moves } = window.duel('blastoise', id), poses = new Set();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 40, y: user.y });
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 400; i++) {
    b.step();
    poses.add(user.anim);
    if (i === 24) b.hit(foe, user, { name: 'Strike', type: 'normal', cat, power: 20 }, { frac: 1, kb: 0, kbAng: 0 });
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp, held: user.freezeFrame };
}

// Runs inside the page (sent as source text): the moves `names`, played by Mega Blastoise to their end and broken off.
async function megaInPage(names) {
  const { engine, play, poolOf } = window, arena = engine.ARENAS[0].key, results = {}, wanted = poolOf('blastoise').filter(({ name }) => names.includes(name));
  const team = (key, trainer, moves, gimmicks) => ({ name: key, trainer, mons: [key], moves: [moves], monBoons: [['ownmoves']], gimmick: null, gimmicks, bot: true, level: 3 });
  for (let from = 0; from < wanted.length; from += 4) {
    const teams = [team('blastoise', 'red', wanted.slice(from, from + 4).map(({ id }) => id), [{ kind: 'mega', mon: 0 }]), team('slowbro', 'blue', poolOf('slowbro').slice(0, 1).map(({ id }) => id), [])];
    const b = engine.createBattle(await engine.loadRankedAssets(engine.battleKeys(teams)), 7, teams, arena);
    while (b.phase !== 'fight') b.step();
    const [user, foe] = b.fighters;
    user.think = foe.think = () => {};
    // (the engine keeps the forms of the battles before: the last is this one's)
    user.megaEvolve(b.speciesTable[Object.keys(b.speciesTable).findLast((key) => key.startsWith('rk_') && b.speciesTable[key].dex === '0009m')]);
    for (let i = 0; i < 60; i++) b.step();
    for (const move of user.moves) {
      const left = [8, 38].map((breakAt) => play({ b, user, foe }, move, { breakAt }).state);
      results[move.name] = { ...play({ b, user, foe }, move), left, isOwn: !!move.pbOwnSize };
    }
  }
  return results;
}

test('the parts of poses that act out a move are there', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of Object.values(acts).flat()) {
      if (!act) continue;
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
});

test("Blastoise's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["blastoise", "blastoisealtcolor", "wartortle"], ["slowbro"])`);
    return page;
  };
  /** `names` in `count` parts, as long as each other: each is played in a page of its own, all at once. */
  const parts = (names, count) => Array.from({ length: count }, (_, i) => names.filter((_, n) => n % count === i));
  const checkClean = (moves) => {
    for (const [name, { ended, state, left }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
      for (const broken of left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      await Promise.all([DRAWN, ...parts(ACTED, 3)].map(async (names) => {
        const page = await duels();
        const { missing, moves } = (await page.evaluate(`(${playAll})(["blastoise"], ["blastoise"], ${JSON.stringify(names)})`)).blastoise;
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(missing, [], 'it can learn them all');
        checkClean(moves);
        for (const [name, { now, then, told, damage, poses }] of Object.entries(moves)) {
          assert.ok(poses.some((pose) => pose in anims), `${name}: ${poses}`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
          if (DRAWN.includes(name)) assert.ok(damage > 0, `${name} deals damage`);
        }
      }));
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      await Promise.all(parts(DRAWN, 3).map(async (names) => {
        const page = await duels(), compared = await page.evaluate(`(${compareLooks})("blastoise", ${JSON.stringify(names)})`);
        for (const [name, throws] of Object.entries(compared))
          throws.forEach(([engine, own], isLucky) => {
            const { damage, gained, ...effects } = engine, { damage: ownDamage, gained: ownGained, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
            assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * (APART[name] || 0.05)), `${what}: ${ownDamage} of ${damage}`);
            assert.ok(Math.abs(gained - ownGained) <= 2, `${what}: ${ownGained} HP of ${gained}`); // (the recoil)
            assert.deepEqual(ownEffects, effects, what);
          });
        assert.equal(await page.evaluate(`!!window.duel('wartortle', 'kyogre:Ice Beam').moves[0].pbOwnSize`), false, 'others keep the look they had');
      }));
    });

    await t.test('Counter and Mirror Coat: struck while it waits, it strikes back', async () => {
      const page = await duels();
      for (const [name, cat, pose] of [['Counter', 'phys', 'PunchOut'], ['Mirror Coat', 'spec', 'TensedUp']]) {
        const id = await page.evaluate(`window.poolOf('blastoise').find((move) => move.name === ${JSON.stringify(name)}).id`);
        const { ended, poses, damage, held } = await page.evaluate(`(${counterInPage})(${JSON.stringify(id)}, "${cat}")`);
        assert.ok(ended && damage > 0 && held === null, `${name}: ${damage} damage`);
        assert.ok(poses.includes(pose), `${name}: ${poses}`);
      }
    });

    await t.test('its skin plays them too', async () => {
      const page = await duels();
      const { moves } = (await page.evaluate(`(${playAll})(["blastoisealtcolor"], ["blastoisealtcolor"], ${JSON.stringify(DRAWN)})`)).blastoisealtcolor;
      assert.ok(Object.keys(moves).length > 5);
      checkClean(moves);
    });

    await t.test('and so does Mega Blastoise', async () => {
      const moves = await (await duels()).evaluate(`(${megaInPage})(${JSON.stringify(DRAWN)})`);
      assert.deepEqual(Object.keys(moves).sort(), [...DRAWN].sort());
      checkClean(moves);
      for (const name of ['Hydro Pump', 'Hydro Cannon', 'Ice Beam']) assert.ok(moves[name].isOwn && moves[name].damage > 0, name);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
